import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db, { AASHRAY_DB, RPL_DB } from '../config/db.js';
import { getFieldValue } from '../utils/helpers.js';
import { processAccommodationBooking } from '../services/roomBookingService.js';
import { ensureGuestCard } from '../services/guestCardService.js';
import { cleanDomesticPhone } from '../utils/phoneFormatter.js';
import logger from '../config/logger.js';
import { getRegistrationSettings, DEFAULT_EDITS_LOCKED_MESSAGE } from '../services/registrationSettingsService.js';

const router = Router();

// Public Endpoint: Check card_db res_status by mobile
router.get('/registration/card-status', async (req, res) => {
  try {
    const cleanMob = String(req.query.mobile || '').replace(/\D/g, '').slice(-10);
    if (cleanMob.length < 10) {
      return res.json({ success: true, res_status: null });
    }
    const [cards] = await db.query(
      `SELECT res_status FROM ${AASHRAY_DB}.card_db WHERE RIGHT(REGEXP_REPLACE(mobno, '[^0-9]', ''), 10) = ? LIMIT 1`,
      [cleanMob]
    );
    res.json({ success: true, res_status: cards[0]?.res_status || null });
  } catch (error) {
    logger.error('[CARD STATUS ERROR]:', error);
    res.json({ success: true, res_status: null });
  }
});

// Public Endpoint: Read-only Stay / Room Allocation list (no sensitive contact fields)
router.get('/stay', async (req, res) => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS ${RPL_DB}.rpl_stay_allocations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        centre VARCHAR(120) DEFAULT '',
        gender VARCHAR(32) DEFAULT '',
        room_no VARCHAR(100) DEFAULT 'NA',
        checkin VARCHAR(32) DEFAULT '2026-12-25',
        checkout VARCHAR(32) DEFAULT '2026-12-27',
        status VARCHAR(64) DEFAULT 'confirmed',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    const [rows] = await db.query(`
      SELECT id, name, centre, gender, room_no, checkin, checkout, status
      FROM ${RPL_DB}.rpl_stay_allocations
      ORDER BY name ASC
    `);
    const data = rows.map((r) => ({
      id: `stay-${r.id}`,
      name: r.name || '',
      centre: r.centre || '',
      gender: r.gender || '',
      roomNo: r.room_no || 'NA',
      checkin: r.checkin || '2026-12-25',
      checkout: r.checkout || '2026-12-27',
      status: r.status || 'confirmed',
    }));
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching public stay list:', error);
    res.status(500).json({ success: false, error: 'Failed to load stay allocations.' });
  }
});

// Public Endpoint: Get Registration Mode (open / waitlist / closed)
router.get('/registration/status', async (req, res) => {
  try {
    const settings = await getRegistrationSettings();
    res.json({
      success: true,
      ...settings,
    });
  } catch (error) {
    logger.error('[REGISTRATION STATUS ERROR]:', error);
    res.status(500).json({ success: false, error: 'Failed to load registration status.' });
  }
});

// Handle Registration (Dynamic Validation & Atomic Save)
router.post('/register', async (req, res) => {
  const {
    sport_id,
    full_name,
    email,
    mobile,
    player_photo_url,
    payment_utr,
    payment_receipt_url,
    general_details,
    sport_answers,
    answers,
  } = req.body;

  if (!full_name || !email || !mobile) {
    return res.status(400).json({ error: 'Missing core registration fields.' });
  }

  try {
    const activeSport = sport_id || 'cricket';
    const cleanFullName = full_name.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobile.trim();
    const mobile10 = cleanDomesticPhone(cleanMobile);

    // Prepare clean sanitized answers (Ensure no raw base64 data URLs enter MySQL)
    const sanitizedAnswers = answers ? { ...answers } : {};
    delete sanitizedAnswers.photoDataUrl;
    if (typeof sanitizedAnswers.photoPreview === 'string' && sanitizedAnswers.photoPreview.startsWith('data:')) {
      delete sanitizedAnswers.photoPreview;
    }

    const cleanGeneralDetails = general_details ? { ...general_details } : { ...sanitizedAnswers };
    delete cleanGeneralDetails.photoDataUrl;
    delete cleanGeneralDetails.tags; // Admin-only field; never allow public form submissions to set or overwrite tags
    if (typeof cleanGeneralDetails.photoPreview === 'string' && cleanGeneralDetails.photoPreview.startsWith('data:')) {
      delete cleanGeneralDetails.photoPreview;
    }

    const cleanSportAnswers = sport_answers ? { ...sport_answers } : {};

    if (req.body.referrerMobile) cleanGeneralDetails.referrerMobile = req.body.referrerMobile;
    if (req.body.referrerName) cleanGeneralDetails.referrerName = req.body.referrerName;
    if (req.body.referrerCardNo) cleanGeneralDetails.referrerCardNo = req.body.referrerCardNo;

    const isSpectator = cleanGeneralDetails.registrationType === 'spectator' || (Array.isArray(cleanGeneralDetails.selectedSports) && cleanGeneralDetails.selectedSports.includes('spectator')) || req.body.sport_id === 'spectator';

    const cleanPhotoUrl = isSpectator ? null : (
      player_photo_url || 
      sanitizedAnswers.photoDriveUrl || 
      sanitizedAnswers.player_photo_url || 
      cleanGeneralDetails.player_photo_url || 
      cleanGeneralDetails.photoDriveUrl || 
      cleanGeneralDetails.photoUrl || 
      null
    );

    const cleanPaymentUtr = 
      payment_utr || 
      sanitizedAnswers.payment_utr || 
      sanitizedAnswers.paymentUtr || 
      cleanGeneralDetails.payment_utr || 
      cleanGeneralDetails.paymentUtr || 
      null;

    const cleanReceiptUrl = 
      payment_receipt_url || 
      req.body.payment_receipt || 
      sanitizedAnswers.payment_receipt_url || 
      sanitizedAnswers.payment_receipt || 
      sanitizedAnswers.paymentReceiptUrl || 
      sanitizedAnswers.paymentReceipt || 
      cleanGeneralDetails.payment_receipt_url || 
      cleanGeneralDetails.payment_receipt || 
      cleanGeneralDetails.paymentReceiptUrl || 
      cleanGeneralDetails.paymentReceipt || 
      null;

    const cleanCheckInDate = req.body.check_in_date || sanitizedAnswers.checkInDate || sanitizedAnswers.check_in_date || '2026-12-25';
    const cleanCheckOutDate = req.body.check_out_date || sanitizedAnswers.checkOutDate || sanitizedAnswers.check_out_date || '2026-12-27';

    // Combined lookup object for dynamic validation
    const lookupAnswers = {
      full_name: cleanFullName,
      fullName: cleanFullName,
      email: cleanEmail,
      mobile: cleanMobile,
      mobile_number: cleanMobile,
      mobileNumber: cleanMobile,
      ...cleanGeneralDetails,
      ...sanitizedAnswers,
    };

    // A. Fetch rules for this registration
    const [fields] = await db.query(
      `SELECT field_key, field_type, label, options, validation_rules FROM ${RPL_DB}.rpl_registration_fields WHERE sport_id = ? OR sport_id IS NULL`,
      [activeSport]
    );

    const validationErrors = {};

    // B. Run Dynamic Validation
    fields.forEach((field) => {
      const value = getFieldValue(lookupAnswers, field.field_key);
      const rules = typeof field.validation_rules === 'string' ? JSON.parse(field.validation_rules) : (field.validation_rules || {});
      const options = typeof field.options === 'string' ? JSON.parse(field.options) : (field.options || []);

      if (rules.required && (value === undefined || value === null || String(value).trim() === '')) {
        if (['full_name', 'email', 'mobile', 'centre'].includes(field.field_key)) {
          validationErrors[field.field_key] = `${field.label} is required.`;
          return;
        } else {
          logger.warn(`[RPL Validation Notice] Field '${field.field_key}' is empty, proceeding with save.`);
        }
      }

      if (field.field_type === 'select' && value && Array.isArray(options) && options.length > 0) {
        const isMatch = options.some((opt) => {
          const optStr = String(typeof opt === 'object' ? opt.value || opt.id || opt.label : opt).toLowerCase();
          const valStr = String(value).toLowerCase();
          return optStr === valStr || valStr.includes(optStr) || optStr.includes(valStr);
        });
        if (!isMatch) {
          logger.warn(`[RPL Validation Notice] Option '${value}' for '${field.field_key}' accepted.`);
        }
      }

      if (field.field_type === 'number' && value !== undefined && value !== null && value !== '') {
        const numVal = Number(value);
        if (isNaN(numVal)) {
          validationErrors[field.field_key] = `${field.label} must be a number.`;
        } else {
          if (rules.min !== undefined && numVal < rules.min) {
            validationErrors[field.field_key] = `${field.label} must be at least ${rules.min}.`;
          }
          if (rules.max !== undefined && numVal > rules.max) {
            validationErrors[field.field_key] = `${field.label} cannot exceed ${rules.max}.`;
          }
        }
      }
    });

    if (Object.keys(validationErrors).length > 0) {
      logger.warn('[RPL Registration Warning] Validation errors:', validationErrors);
      return res.status(400).json({ success: false, errors: validationErrors });
    }

    // Fetch live registration mode settings (open | waitlist | closed)
    const regSettings = await getRegistrationSettings();
    const playerMode = regSettings.player_registration_mode || 'open';
    const spectatorMode = regSettings.spectator_registration_mode || 'open';

    // C. Atomic Transaction for Multi-Table Writes (Aashray Standard)
    const connection = await db.getConnection();
    await connection.beginTransaction();

    let id;
    let isUpdate = false;
    let finalGeneralDetails = cleanGeneralDetails;
    let finalPaymentStatus = 'pending';
    let accommodationResult = { booked: false };

    try {
      const [existingRegs] = await connection.query(
        `SELECT id, full_name, email, mobile, payment_status, player_photo_url, payment_utr, payment_receipt_url, general_details, sport_answers FROM ${RPL_DB}.rpl_registrations WHERE COALESCE(is_archived, 0) = 0 AND (id = ? OR mobile = ? OR mobile LIKE ?) ORDER BY submitted_at DESC LIMIT 1`,
        [req.body.registration_id || '', cleanMobile, `%${mobile10}`]
      );

      if (existingRegs.length > 0) {
        const regSettings = await getRegistrationSettings();
        if (!regSettings.effective_allow_form_edits) {
          await connection.rollback();
          connection.release();
          return res.status(403).json({
            success: false,
            code: 'EDITS_DISABLED',
            error: DEFAULT_EDITS_LOCKED_MESSAGE,
          });
        }
        isUpdate = true;
        const prevRow = existingRegs[0];
        id = prevRow.id;

        let prevGeneral = {};
        let prevSports = {};
        try {
          prevGeneral = typeof prevRow.general_details === 'string' ? JSON.parse(prevRow.general_details) : (prevRow.general_details || {});
        } catch (e) {
          prevGeneral = {};
        }
        try {
          prevSports = typeof prevRow.sport_answers === 'string' ? JSON.parse(prevRow.sport_answers) : (prevRow.sport_answers || {});
        } catch (e) {
          prevSports = {};
        }

        const mergedSportAnswers = { ...prevSports, ...cleanSportAnswers };
        const mergedGeneralDetails = { ...prevGeneral, ...cleanGeneralDetails };
        const incomingIsSpectator =
          cleanGeneralDetails.registrationType === 'spectator' ||
          (Array.isArray(cleanGeneralDetails.selectedSports) && cleanGeneralDetails.selectedSports.includes('spectator')) ||
          req.body.sport_id === 'spectator';
        let allSelectedSports = Array.from(new Set([
          ...(Array.isArray(prevGeneral.selectedSports) ? prevGeneral.selectedSports : []),
          ...(Array.isArray(cleanGeneralDetails.selectedSports) ? cleanGeneralDetails.selectedSports : []),
          ...Object.keys(mergedSportAnswers),
        ]));
        if (incomingIsSpectator) {
          allSelectedSports = ['spectator'];
        } else {
          allSelectedSports = allSelectedSports.filter((s) => s !== 'spectator');
        }
        mergedGeneralDetails.selectedSports = allSelectedSports;
        mergedGeneralDetails.registrationType = incomingIsSpectator ? 'spectator' : 'player';
        const computedSportsCount = Math.max(1, allSelectedSports.length);
        const prevSportsCount = Math.max(1, Array.isArray(prevGeneral.selectedSports) ? prevGeneral.selectedSports.length : 1);
        const newlyAddedSportsCount = Math.max(0, computedSportsCount - prevSportsCount);
        const regType = mergedGeneralDetails.registrationType || cleanGeneralDetails.registrationType || (allSelectedSports.includes('spectator') ? 'spectator' : 'player');
        const isSpectator = regType === 'spectator';
        const accomRequired = mergedGeneralDetails.accommodationRequired || cleanGeneralDetails.accommodationRequired || 'No';
        const extraTshirtChoice = isSpectator
          ? (cleanGeneralDetails.spectatorTshirt || cleanGeneralDetails.extraTshirt || 'No')
          : (cleanGeneralDetails.extraTshirt || mergedGeneralDetails.extraTshirt || 'No');
        const extraTshirtCost = extraTshirtChoice === 'Yes' ? 500 : 0;
        const specDates = cleanGeneralDetails.spectatorDates || cleanGeneralDetails.spectatorDays || mergedGeneralDetails.spectatorDates || mergedGeneralDetails.spectatorDays || [];
        const specDaysCount = Array.isArray(specDates) && specDates.length > 0 ? specDates.length : 1;
        const spectatorBase = cleanGeneralDetails.spectatorOption === 'single-day' ? 1100 : accomRequired === 'Yes' ? 3000 : (specDaysCount * 720);
        const isSpectatorAll3Days = isSpectator && (accomRequired === 'Yes' || (Array.isArray(specDates) && specDates.length === 3));
        if (isSpectator && !isSpectatorAll3Days) {
          delete mergedGeneralDetails.nostalgiaSport;
          delete mergedGeneralDetails.nostalgia_sport;
          delete mergedGeneralDetails.nostalgiaSports;
          if (mergedSportAnswers && mergedSportAnswers['90s-nostalgia']) {
            delete mergedSportAnswers['90s-nostalgia'];
          }
        }
        const existingFamily = mergedGeneralDetails.existingRplFamily || cleanGeneralDetails.existingRplFamily || 'No';
        const playerBase = existingFamily === 'Yes' ? 3600 : 3900;
        const regSports = Array.isArray(mergedGeneralDetails.selectedSports) ? mergedGeneralDetails.selectedSports : (Array.isArray(cleanGeneralDetails.selectedSports) ? cleanGeneralDetails.selectedSports : []);
        const hasCricket = regSports.some((s) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
        const hasFootball = !isSpectator && regSports.includes('football');
        const isFootballMultiSport = hasFootball && hasCricket;
        const footballJerseyFee = isFootballMultiSport ? 500 : 0;
        const computedFee = isSpectator
          ? spectatorBase + extraTshirtCost
          : playerBase + footballJerseyFee + extraTshirtCost;

        const prevUtrs = String(prevRow.payment_utr || prevGeneral.payment_utr || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const newUtrs = String(cleanPaymentUtr || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const mergedUtrList = Array.from(new Set([...prevUtrs, ...newUtrs]));
        const finalPaymentUtr = mergedUtrList.length > 0 ? mergedUtrList.join(', ') : null;

        const prevReceipts = String(prevRow.payment_receipt_url || prevGeneral.payment_receipt_url || prevGeneral.payment_receipt || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const newReceipts = String(cleanReceiptUrl || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const mergedReceiptList = Array.from(new Set([...prevReceipts, ...newReceipts]));
        const finalReceiptUrl = mergedReceiptList.length > 0 ? mergedReceiptList.join(', ') : null;

        const isAlreadyPaid = (prevRow.payment_status || '').toLowerCase() === 'approved' || prevReceipts.length > 0 || prevUtrs.length > 0;
        const prevHadExtraTshirt = prevGeneral.extraTshirt === 'Yes';
        const newlyAddedExtraTshirt = !prevHadExtraTshirt && extraTshirtChoice === 'Yes';
        const prevSelectedSports = Array.isArray(prevGeneral.selectedSports) ? prevGeneral.selectedSports : [];
        const prevHadCricket = prevSelectedSports.some((s) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
        const prevHadFootball = !isSpectator && prevSelectedSports.includes('football');
        const newlyAddedFootballMultiSport = isFootballMultiSport && !(prevHadCricket && prevHadFootball);
        const incrementalFee = isAlreadyPaid
          ? ((newlyAddedExtraTshirt ? 500 : 0) + (newlyAddedFootballMultiSport ? 500 : 0))
          : computedFee;

        mergedGeneralDetails.totalAmount = computedFee;
        mergedGeneralDetails.calculatedFee = computedFee;
        mergedGeneralDetails.incrementalFee = incrementalFee;
        mergedGeneralDetails.paymentReceipts = mergedReceiptList;
        mergedGeneralDetails.paymentUtrs = mergedUtrList;
        mergedGeneralDetails.payment_receipt = finalReceiptUrl;
        mergedGeneralDetails.payment_receipt_url = finalReceiptUrl;
        mergedGeneralDetails.paymentReceiptUrl = finalReceiptUrl;
        mergedGeneralDetails.payment_utr = finalPaymentUtr;
        finalGeneralDetails = mergedGeneralDetails;

        const finalPhotoUrl = isSpectator ? null : (cleanPhotoUrl || prevRow.player_photo_url || null);
        const hasNewPayment = newUtrs.length > 0 || newReceipts.length > 0;
        const hasNewSports = newlyAddedSportsCount > 0;
        const incomingStatusIsPending = (req.body.payment_status || '').toLowerCase() === 'pending';

        const prevStatus = String(prevRow.payment_status || 'pending').toLowerCase();
        if (prevStatus === 'approved') {
          finalPaymentStatus = 'approved';
        } else if (prevStatus === 'waitlist') {
          finalPaymentStatus = 'waitlist';
        } else {
          finalPaymentStatus = 'pending';
        }

        await connection.query(
          `UPDATE ${RPL_DB}.rpl_registrations 
           SET full_name = ?, email = ?, mobile = ?, check_in_date = ?, check_out_date = ?, 
               player_photo_url = ?, payment_status = ?, payment_utr = ?, payment_receipt_url = ?, 
               general_details = ?, sport_answers = ?, submitted_at = NOW() 
           WHERE id = ?`,
          [
            cleanFullName,
            cleanEmail,
            cleanMobile,
            cleanCheckInDate,
            cleanCheckOutDate,
            finalPhotoUrl,
            finalPaymentStatus,
            finalPaymentUtr,
            finalReceiptUrl,
            JSON.stringify(mergedGeneralDetails),
            JSON.stringify(mergedSportAnswers),
            id,
          ]
        );

        logger.info(`[RPL Registration UPDATE] Player "${cleanFullName}" updated in rpl_registrations with ID: ${id} (Status: ${finalPaymentStatus}, Fee: ₹${computedFee})`);
      } else {
        id = uuidv4();
        const regType = cleanGeneralDetails.registrationType || (cleanGeneralDetails.selectedSports?.includes('spectator') ? 'spectator' : 'player');
        const isSpectator = regType === 'spectator';
        const activeMode = isSpectator ? spectatorMode : playerMode;
        const activeClosedMsg = isSpectator ? regSettings.spectator_closed_message : regSettings.closed_message;

        if (activeMode === 'closed') {
          await connection.rollback();
          return res.status(403).json({
            success: false,
            code: 'REGISTRATION_CLOSED',
            error: activeClosedMsg,
          });
        }

        const isNewWaitlistEntry = activeMode === 'waitlist';
        finalPaymentStatus = isNewWaitlistEntry ? 'waitlist' : 'pending';

        const accomRequired = cleanGeneralDetails.accommodationRequired || 'No';
        const extraTshirtChoice = isSpectator
          ? (cleanGeneralDetails.spectatorTshirt || cleanGeneralDetails.extraTshirt || 'No')
          : (cleanGeneralDetails.extraTshirt || 'No');
        const extraTshirtCost = extraTshirtChoice === 'Yes' ? 500 : 0;
        const specDates = cleanGeneralDetails.spectatorDates || cleanGeneralDetails.spectatorDays || [];
        const specDaysCount = Array.isArray(specDates) && specDates.length > 0 ? specDates.length : 1;
        const spectatorBase = cleanGeneralDetails.spectatorOption === 'single-day' ? 1100 : accomRequired === 'Yes' ? 3000 : (specDaysCount * 720);
        const isSpectatorAll3Days = isSpectator && (accomRequired === 'Yes' || (Array.isArray(specDates) && specDates.length === 3));
        if (isSpectator && !isSpectatorAll3Days) {
          delete cleanGeneralDetails.nostalgiaSport;
          delete cleanGeneralDetails.nostalgia_sport;
          delete cleanGeneralDetails.nostalgiaSports;
          if (sanitizedAnswers && sanitizedAnswers['90s-nostalgia']) {
            delete sanitizedAnswers['90s-nostalgia'];
          }
          if (cleanSportAnswers && cleanSportAnswers['90s-nostalgia']) {
            delete cleanSportAnswers['90s-nostalgia'];
          }
        }
        const existingFamily = cleanGeneralDetails.existingRplFamily || 'No';
        const playerBase = existingFamily === 'Yes' ? 3600 : 3900;
        const regSports = Array.isArray(cleanGeneralDetails.selectedSports) ? cleanGeneralDetails.selectedSports : [];
        const hasCricket = regSports.some((s) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
        const hasFootball = !isSpectator && regSports.includes('football');
        const isFootballMultiSport = hasFootball && hasCricket;
        const footballJerseyFee = isFootballMultiSport ? 500 : 0;
        const newFee = isSpectator
          ? spectatorBase + extraTshirtCost
          : playerBase + footballJerseyFee + extraTshirtCost;
        cleanGeneralDetails.totalAmount = newFee;
        cleanGeneralDetails.calculatedFee = newFee;
        cleanGeneralDetails.incrementalFee = newFee;

        if (isNewWaitlistEntry) {
          cleanGeneralDetails.waitlistedAt = new Date().toISOString();
        } else if (!cleanGeneralDetails.cardNo) {
          // Auto-create an Aashray guest card within the transaction (skip for waitlist until promoted & paid)
          const guestCardNo = await ensureGuestCard({
            fullName: cleanFullName,
            mobile: mobile10,
            email: cleanEmail,
            gender: cleanGeneralDetails.gender || 'Male',
            dob: cleanGeneralDetails.dateOfBirth || null,
            centre: cleanGeneralDetails.centre || 'Mumbai',
            photoUrl: cleanPhotoUrl || null,
            referrerCardNo: cleanGeneralDetails.referrerCardNo || null,
            connection,
          });
          if (guestCardNo) {
            cleanGeneralDetails.cardNo = guestCardNo;
            logger.info(`[RPL Registration] Assigned Aashray guest card ${guestCardNo} to new player "${cleanFullName}"`);
          }
        }

        await connection.query(
          `INSERT INTO ${RPL_DB}.rpl_registrations 
           (id, full_name, email, mobile, check_in_date, check_out_date, player_photo_url, payment_status, payment_utr, payment_receipt_url, general_details, sport_answers) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            cleanFullName,
            cleanEmail,
            cleanMobile,
            cleanCheckInDate,
            cleanCheckOutDate,
            cleanPhotoUrl,
            finalPaymentStatus,
            cleanPaymentUtr,
            cleanReceiptUrl,
            JSON.stringify(cleanGeneralDetails),
            JSON.stringify(cleanSportAnswers),
          ]
        );

        logger.info(`[RPL Registration SUCCESS] Player "${cleanFullName}" saved to rpl_registrations with ID: ${id} (Status: ${finalPaymentStatus}, Fee: ₹${newFee})`);
      }

      if (finalPaymentStatus !== 'waitlist') {
        // Record transaction in RPL.rpl_transactions ledger
        const sportsList = Array.isArray(finalGeneralDetails.selectedSports) && finalGeneralDetails.selectedSports.length > 0
          ? finalGeneralDetails.selectedSports.join(', ')
          : (req.body.sport_id || 'Cricket');
        const isSpectator = finalGeneralDetails.registrationType === 'spectator' || req.body.sport_id === 'spectator' || (Array.isArray(finalGeneralDetails.selectedSports) && finalGeneralDetails.selectedSports.includes('spectator'));
        const txnCategory = isSpectator ? 'spectator' : 'sports';
        const txnStatus = (finalPaymentStatus || 'pending') === 'approved' ? 'completed' : 'pending';
        const cardNoVal = finalGeneralDetails.cardNo || `GUEST_${mobile10.slice(-6) || 'RPL'}`;
        const existingFamily = finalGeneralDetails.existingRplFamily || 'No';
        const defaultBase = existingFamily === 'Yes' ? 3600 : 3900;
        const parsedSports = Array.isArray(finalGeneralDetails.selectedSports) ? finalGeneralDetails.selectedSports : [];
        const hasCricket = parsedSports.some((s) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
        const hasFootball = !isSpectator && parsedSports.includes('football');
        const isFootballMultiSport = hasFootball && hasCricket;
        const footballCost = isFootballMultiSport ? 500 : 0;
        const fallbackFee = defaultBase + footballCost + (finalGeneralDetails.extraTshirt === 'Yes' ? 500 : 0);
        const finalFeeVal = finalGeneralDetails.incrementalFee !== undefined 
          ? finalGeneralDetails.incrementalFee 
          : (finalGeneralDetails.calculatedFee || finalGeneralDetails.totalAmount || fallbackFee);

        if (Number(finalFeeVal) > 0) {
          await connection.query(
            `INSERT INTO ${RPL_DB}.rpl_transactions 
             (cardno, bookingid, category, amount, discount, upi_ref, description, status, updatedBy, createdAt, updatedAt, razorpay_order_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?)
             ON DUPLICATE KEY UPDATE 
               category = VALUES(category),
               amount = VALUES(amount),
               upi_ref = VALUES(upi_ref),
               description = VALUES(description),
               status = VALUES(status),
               updatedAt = NOW(),
               razorpay_order_id = COALESCE(VALUES(razorpay_order_id), razorpay_order_id)`,
            [
              cardNoVal,
              id,
              txnCategory,
              finalFeeVal,
              0,
              finalGeneralDetails.payment_utr || 'NA',
              `RPL Season 9 Registration (${sportsList})`,
              txnStatus,
              'RPL_APP',
              req.body.razorpay_order_id || null,
            ]
          );
        }

        // Process Room & Meal Booking within the transaction
        const hasStay = isSpectator
          ? (finalGeneralDetails.accommodationRequired === 'Yes' || finalGeneralDetails.spectatorOption === 'with-stay')
          : (finalGeneralDetails.accommodationRequired === 'Yes');
        const shouldBookMeals = !isSpectator || hasStay || finalGeneralDetails.spectatorOption === 'single-day';

        accommodationResult = await processAccommodationBooking({
          cardno: finalGeneralDetails.cardNo || null,
          fullName: cleanFullName,
          email: cleanEmail,
          mobile: cleanMobile,
          centre: finalGeneralDetails.centre || 'Mumbai',
          gender: finalGeneralDetails.gender || 'Male',
          checkInDate: cleanCheckInDate,
          checkOutDate: cleanCheckOutDate,
          accommodationRequired: hasStay ? 'Yes' : 'No',
          spectatorOption: finalGeneralDetails.spectatorOption,
          registrationType: isSpectator ? 'spectator' : 'player',
          foodPreference: finalGeneralDetails.foodPreference || 'Regular',
          bookMeals: shouldBookMeals,
          connection,
        });
      }

      // Commit transaction
      await connection.commit();
      logger.info(`[RPL Registration TRANSACTION COMMITTED] ID: ${id}`);
    } catch (txErr) {
      await connection.rollback();
      logger.error(`[RPL Registration TRANSACTION ROLLBACK] Registration failed: ${txErr.message}`, { error: txErr });
      throw txErr;
    } finally {
      connection.release();
    }

    if (accommodationResult.booked) {
      logger.info(`[RPL Accommodation SUCCESS] Pre/Post stay requests synced for "${cleanFullName}":`, accommodationResult.bookings);
    }

    res.json({
      success: true,
      isUpdate,
      payment_status: finalPaymentStatus,
      message: finalPaymentStatus === 'waitlist'
        ? 'Added to RPL Season 9 Player Waitlist'
        : (isUpdate ? 'Registration updated successfully' : 'Registration submitted successfully'),
      registration_id: id,
      accommodation: accommodationResult,
    });
  } catch (error) {
    logger.error(`Registration processing error: ${error.message}`, { error });
    res.status(500).json({ error: 'Failed to process registration.' });
  }
});

// GET /api/consent/lookup?mobile=<10-digits> (All active registrations regardless of payment status)
router.get('/consent/lookup', async (req, res) => {
  try {
    const digits = String(req.query.mobile || '').replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    const [rows] = await db.query(
      `SELECT id, full_name, mobile, payment_status, general_details
       FROM ${RPL_DB}.rpl_registrations
       WHERE COALESCE(is_archived, 0) = 0
         AND RIGHT(REGEXP_REPLACE(mobile, '[^0-9]', ''), 10) = ?`,
      [digits]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'No active registration found for this mobile number.' });
    }

    const calcAgeFromDob = (dobVal) => {
      if (!dobVal) return '';
      const d = new Date(dobVal);
      if (Number.isNaN(d.getTime())) return '';
      const today = new Date();
      let age = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1;
      return age > 0 && age < 120 ? String(age) : '';
    };

    // Look up team assignments by registration ID with gender-aware priority:
    // kaccha_pakka (4) > (female: womens 3 > main 2 | male: main 3 > womens 2) > football/other (1)
    let teamsByPlayerId = new Map();
    try {
      const [teamRows] = await db.query(
        `SELECT name, sport_id, league, players FROM ${RPL_DB}.rpl_cricket_teams`
      );
      for (const tr of teamRows || []) {
        let squad = [];
        try {
          squad = typeof tr.players === 'string' ? JSON.parse(tr.players || '[]') : (tr.players || []);
        } catch {
          squad = [];
        }
        for (const p of squad) {
          const pid = p?.id || p?.registrationId || p?.playerId;
          if (!pid) continue;
          const key = String(pid);
          if (!teamsByPlayerId.has(key)) teamsByPlayerId.set(key, []);
          teamsByPlayerId.get(key).push({
            name: tr.name,
            sportId: String(tr.sport_id || 'cricket').toLowerCase(),
            league: String(tr.league || '').toLowerCase(),
          });
        }
      }
    } catch {
      // non-fatal
    }
    const pickBestTeam = (pid, gender) => {
      const list = teamsByPlayerId.get(String(pid)) || [];
      if (!list.length) return '';
      const isFemale = ['female', 'f'].includes(String(gender || '').toLowerCase());
      const score = (t) => {
        if (t.sportId === 'cricket' && t.league.includes('kac')) return 4;
        if (t.sportId === 'cricket' && t.league.includes('women')) return isFemale ? 3 : 2;
        if (t.sportId === 'cricket') return isFemale ? 2 : 3;
        return 1;
      };
      return [...list].sort((a, b) => score(b) - score(a))[0].name;
    };

    const getCardNo = (r) => {
      const gen = typeof r.general_details === 'string'
        ? JSON.parse(r.general_details || '{}')
        : (r.general_details || {});
      return String(gen.cardno || gen.cardNumber || gen.card_no || gen.card_number || '').trim();
    };
    // Look up card DOB from AASHRAY_DB.card_db by cardno or mobile
    const cardMap = new Map();
    const cardNos = [...new Set(rows.map(getCardNo).filter(Boolean))];
    try {
      if (cardNos.length > 0) {
        const placeholders = cardNos.map(() => '?').join(',');
        const [cardRows] = await db.query(
          `SELECT cardno, DATE_FORMAT(dob, '%Y-%m-%d') as dob, address, mobno
           FROM ${AASHRAY_DB}.card_db
           WHERE cardno IN (${placeholders})`,
          cardNos
        );
        for (const c of cardRows || []) {
          cardMap.set(String(c.cardno).trim(), c);
        }
      }
      // Fallback lookup by 10-digit mobile if cardno wasn't in general_details
      const [mobRows] = await db.query(
        `SELECT cardno, DATE_FORMAT(dob, '%Y-%m-%d') as dob, address, mobno
         FROM ${AASHRAY_DB}.card_db
         WHERE RIGHT(REGEXP_REPLACE(mobno, '[^0-9]', ''), 10) = ?`,
        [digits]
      );
      if (mobRows?.length) {
        cardMap.set(`mob:${digits}`, mobRows[0]);
      }
    } catch {
      // non-fatal if card_db schema differs
    }

    const playerRows = rows.filter((r) => {
      const gen = typeof r.general_details === 'string'
        ? JSON.parse(r.general_details || '{}')
        : (r.general_details || {});
      const type = String(gen.registrationType || gen.participantType || '').toLowerCase();
      return !gen.isSpectator && type !== 'spectator';
    });
    if (!playerRows.length) {
      return res.status(403).json({
        error: 'This consent form is for players only. Spectators do not need to submit it.',
      });
    }

    const participants = playerRows.map((r) => {
      const gen = typeof r.general_details === 'string'
        ? JSON.parse(r.general_details || '{}')
        : (r.general_details || {});
      const tags = Array.isArray(gen.tags) ? gen.tags : [];
      const isKachha = tags.some((t) => /kac?h+a/i.test(String(t || '')));
      const cd = gen.consentDetails || {};
      const card = cardMap.get(getCardNo(r)) || cardMap.get(`mob:${digits}`) || {};
      const computedAge = calcAgeFromDob(gen.dob || card.dob);
      const cardAddr = card.address || '';
      return {
        id: r.id,
        fullName: r.full_name,
        mobile: r.mobile,
        centre: gen.centre || '',
        age: cd.age || gen.age || computedAge || '',
        residingAt: cd.residingAt || gen.address || cardAddr || '',
        teamName: cd.teamName || gen.teamName || gen.team || pickBestTeam(r.id, gen.gender) || '',
        emergencyContact: cd.emergencyContact || '',
        guardianName: cd.guardianName || '',
        guardianMobile: cd.guardianMobile || '',
        isKachha,
        paymentStatus: r.payment_status,
        consentAccepted: Boolean(gen.consentAccepted),
        consentAcceptedAt: gen.consentAcceptedAt || null,
      };
    });
    res.json({ success: true, participants });
  } catch (error) {
    logger.error(`Consent lookup error: ${error.message}`, { error });
    res.status(500).json({ error: 'Failed to look up registration.' });
  }
});

// POST /api/consent (Record participant consent regardless of payment status)
router.post('/consent', async (req, res) => {
  try {
    const {
      registrationId,
      accepted,
      age,
      residingAt,
      teamName,
      emergencyContact,
      guardianName,
      guardianMobile,
    } = req.body || {};
    if (!registrationId || accepted !== true) {
      return res.status(400).json({ error: 'Registration ID and consent acceptance are required.' });
    }
    const [rows] = await db.query(
      `SELECT id, full_name, general_details
       FROM ${RPL_DB}.rpl_registrations
       WHERE id = ? AND COALESCE(is_archived, 0) = 0
       LIMIT 1`,
      [registrationId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Registration not found.' });
    }
    const gen = typeof rows[0].general_details === 'string'
      ? JSON.parse(rows[0].general_details || '{}')
      : (rows[0].general_details || {});
    const consentAcceptedAt = new Date().toISOString();
    gen.consentAccepted = true;
    gen.consentAcceptedAt = consentAcceptedAt;
    gen.consentDetails = {
      age: age ? String(age).trim() : '',
      residingAt: residingAt ? String(residingAt).trim() : '',
      teamName: teamName ? String(teamName).trim() : '',
      emergencyContact: emergencyContact ? String(emergencyContact).trim() : '',
      guardianName: guardianName ? String(guardianName).trim() : '',
      guardianMobile: guardianMobile ? String(guardianMobile).trim() : '',
    };
    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations
       SET general_details = ?
       WHERE id = ?`,
      [JSON.stringify(gen), registrationId]
    );
    res.json({
      success: true,
      registrationId,
      fullName: rows[0].full_name,
      consentAccepted: true,
      consentAcceptedAt,
    });
  } catch (error) {
    logger.error(`Consent submit error: ${error.message}`, { error });
    res.status(500).json({ error: 'Failed to record consent.' });
  }
});

export default router;
