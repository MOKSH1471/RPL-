import { Router } from 'express';
import db, { RPL_DB, AASHRAY_DB } from '../config/db.js';
import { sanitizeDate } from '../utils/helpers.js';
import { processAccommodationBooking } from '../services/roomBookingService.js';
import { ensureGuestCard } from '../services/guestCardService.js';
import { getRegistrationSettings, updateRegistrationSettings } from '../services/registrationSettingsService.js';
import { verifyAuth, requireAnyPermission, requireSuperAdmin, requirePasswordChanged } from '../middleware/auth.js';

const router = Router();

// Secure all /admin endpoints with authentication
router.use('/admin', verifyAuth, requirePasswordChanged);

// 1. Admin Endpoint: Aggregated Stats & Analytics
router.get('/admin/stats', requireAnyPermission(['dashboard']), async (req, res) => {
  try {
    const [regs] = await db.query(`SELECT * FROM ${RPL_DB}.rpl_registrations`);

    let approved = 0;
    let pending = 0;
    let rejected = 0;
    let waitlist = 0;
    let archivedCount = 0;
    let accommodationCount = 0;
    let totalRevenue = 0;
    let pendingRevenue = 0;

    const sportsCount = {
      cricket: 0,
      football: 0,
      'table-tennis': 0,
      carrom: 0,
      'womens-sports': 0,
      'kaccha-pakka': 0,
      spectator: 0,
    };

    let playersCount = 0;
    let spectatorsCount = 0;

    const tshirtSizes = {
      XS: 0,
      S: 0,
      M: 0,
      L: 0,
      XL: 0,
      '2XL': 0,
      '3XL': 0,
      '4XL': 0,
      '5XL': 0,
      Other: 0,
    };

    const centresCount = {};

    regs.forEach((r) => {
      let gen = {};
      try {
        gen = typeof r.general_details === 'string' ? JSON.parse(r.general_details || '{}') : (r.general_details || {});
      } catch (e) {
        gen = {};
      }

      const isTestEmail = Boolean(r.email && (r.email.endsWith('@example.com') || r.email.endsWith('@test.com')));
      const isArchived = Boolean(r.is_archived || gen.isArchived || isTestEmail);

      if (isArchived) {
        archivedCount++;
        return; // Exclude archived players and test entries from active tallies
      }

      const pStatus = (r.payment_status || 'pending').toLowerCase();
      if (pStatus === 'waitlist') {
        waitlist++;
        return; // Exclude waitlisted entries from confirmed headcount, revenue, jersey, and stay tallies
      }

      const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(gen.selectedSports) && gen.selectedSports.includes('spectator')) || r.sport_id === 'spectator';
      if (isSpectator) {
        spectatorsCount++;
      } else {
        playersCount++;
      }

      const selected = Array.isArray(gen.selectedSports) ? gen.selectedSports : (isSpectator ? ['spectator'] : []);
      const isReturningFamily = gen.existingRplFamily === 'Yes';
      let calculatedFee = isReturningFamily ? 3600 : 3900;
      if (isSpectator) {
        const hasStay = gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes';
        const hasTshirt = gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes';
        const specDates = gen.spectatorDates || gen.spectatorDays || [];
        const specDaysCount = Array.isArray(specDates) && specDates.length > 0 ? specDates.length : 1;
        calculatedFee = (gen.spectatorOption === 'single-day' ? 1100 : hasStay ? 3000 : (specDaysCount * 720)) + (hasTshirt ? 500 : 0);
      } else {
        const hasCricket = selected.some(s => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
    const hasFootballMultiSport = selected.includes('football') && hasCricket;
        if (hasFootballMultiSport) calculatedFee += 500;
        const hasExtraTshirt = gen.extraTshirt === 'Yes';
        if (hasExtraTshirt) calculatedFee += 500;
      }
      const effectiveFee = Number(r.payment_amount) || calculatedFee;

      if (pStatus === 'approved') {
        approved++;
        totalRevenue += effectiveFee;
      } else if (pStatus === 'rejected') {
        rejected++;
      } else {
        pending++;
        pendingRevenue += effectiveFee;
      }

      if (gen.accommodationRequired === 'Yes') {
        accommodationCount++;
      }

      // Count base jersey + extra T-shirt for players, or opted-in T-shirt (+₹500) for spectators
      const spectatorHasTshirt = gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes';
      const jerseyQty = !isSpectator
        ? (1 + (gen.extraTshirt === 'Yes' ? 1 : 0))
        : (spectatorHasTshirt ? 1 : 0);
      if (jerseyQty > 0) {
        let rawSize = (gen.tshirtSize || '').trim().toUpperCase();
        if (rawSize === 'XXL') rawSize = '2XL';
        if (rawSize === 'XXXL') rawSize = '3XL';
        if (rawSize) {
          const matchedSizeKey = Object.keys(tshirtSizes).find((k) => rawSize === k || rawSize.startsWith(k)) || 'Other';
          tshirtSizes[matchedSizeKey] = (tshirtSizes[matchedSizeKey] || 0) + jerseyQty;
        }
      }

      const centreName = gen.centre || 'Unspecified';
      centresCount[centreName] = (centresCount[centreName] || 0) + 1;

      selected.forEach((s) => {
        const sKey = String(s).toLowerCase();
        if (sportsCount[sKey] !== undefined) {
          sportsCount[sKey]++;
        } else {
          sportsCount[sKey] = 1;
        }
      });
    });

    res.json({
      success: true,
      stats: {
        totalRegistrations: regs.length - archivedCount - waitlist,
        activeRegistrations: regs.length - archivedCount - waitlist,
        allRegistrationsCount: regs.length,
        playersCount,
        spectatorsCount,
        waitlistCount: waitlist,
        archivedCount,
        payment: { approved, pending, rejected, waitlist, archived: archivedCount },
        financials: {
          totalRevenue,
          pendingRevenue,
          potentialRevenue: totalRevenue + pendingRevenue,
        },
        accommodationCount,
        sportsCount,
        tshirtSizes,
        centresCount,
      },
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ success: false, error: 'Failed to compute admin statistics.' });
  }
});

// 2. Admin Endpoint: List submissions with multi-filtering
router.get('/admin/registrations', requireAnyPermission(['registrations']), async (req, res) => {
  const { payment_status, search, sport } = req.query;
  try {
    let query = `SELECT * FROM ${RPL_DB}.rpl_registrations`;
    const params = [];
    const conditions = [];

    if (payment_status && payment_status !== 'all') {
      if (payment_status === 'archived') {
        conditions.push('(is_archived = TRUE OR JSON_EXTRACT(general_details, "$.isArchived") = true)');
      } else {
        conditions.push('payment_status = ?');
        params.push(payment_status);
      }
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY submitted_at DESC';

    const [rows] = await db.query(query, params);

    let formatted = rows.map((r) => {
      const parsedGeneral = typeof r.general_details === 'string' ? JSON.parse(r.general_details || '{}') : (r.general_details || {});
      const parsedSport = typeof r.sport_answers === 'string' ? JSON.parse(r.sport_answers || '{}') : (r.sport_answers || {});

      const isArchived = Boolean(r.is_archived || parsedGeneral.isArchived);

      const paymentReceiptUrl = 
        r.payment_receipt_url || 
        parsedGeneral.payment_receipt_url || 
        parsedGeneral.payment_receipt || 
        parsedGeneral.paymentReceiptUrl || 
        parsedGeneral.paymentReceipt || 
        null;

      const playerPhotoUrl = 
        r.player_photo_url || 
        parsedGeneral.player_photo_url || 
        parsedGeneral.photoDriveUrl || 
        parsedGeneral.photoUrl || 
        null;

      const paymentUtr = 
        r.payment_utr || 
        parsedGeneral.payment_utr || 
        parsedGeneral.paymentUtr || 
        null;

      return {
        ...r,
        is_archived: isArchived,
        archived_at: r.archived_at || parsedGeneral.archivedAt || null,
        player_photo_url: playerPhotoUrl,
        payment_receipt_url: paymentReceiptUrl,
        payment_utr: paymentUtr,
        general_details: { ...parsedGeneral, isArchived },
        sport_answers: parsedSport,
        answers: { ...parsedGeneral, ...parsedSport, isArchived },
      };
    });

    if (search) {
      const term = String(search).toLowerCase();
      formatted = formatted.filter(
        (r) =>
          r.full_name?.toLowerCase().includes(term) ||
          r.email?.toLowerCase().includes(term) ||
          r.mobile?.includes(term) ||
          r.payment_utr?.toLowerCase().includes(term) ||
          r.general_details?.centre?.toLowerCase().includes(term) ||
          r.general_details?.customJerseyName?.toLowerCase().includes(term)
      );
    }

    if (sport && sport !== 'all') {
      formatted = formatted.filter((r) => {
        const sports = r.general_details?.selectedSports || [];
        return Array.isArray(sports) && sports.includes(sport);
      });
    }

    res.json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('Error fetching registrations:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch registrations.' });
  }
});

// 3. Admin Endpoint: Update Registration (Full Player Edit & Payment Status)
router.patch('/admin/registrations/:id', requireAnyPermission(['registrations']), async (req, res) => {
  const { id } = req.params;
  const {
    full_name,
    email,
    mobile,
    payment_status,
    payment_utr,
    check_in_date,
    check_out_date,
    general_details,
    sport_answers,
  } = req.body;

  try {
    const [existing] = await db.query(`SELECT * FROM ${RPL_DB}.rpl_registrations WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: 'Registration not found.' });
    }

    const current = existing[0];
    const updatedFullName = full_name !== undefined ? String(full_name).trim() : current.full_name;
    const updatedEmail = email !== undefined ? String(email).trim() : current.email;
    const updatedMobile = mobile !== undefined ? String(mobile).trim() : current.mobile;
    const updatedPaymentStatus = payment_status !== undefined ? payment_status : current.payment_status;
    const updatedPaymentUtr = payment_utr !== undefined ? payment_utr : current.payment_utr;
    const updatedCheckIn = sanitizeDate(check_in_date !== undefined ? check_in_date : current.check_in_date);
    const updatedCheckOut = sanitizeDate(check_out_date !== undefined ? check_out_date : current.check_out_date);

    let updatedGeneral = current.general_details;
    if (general_details !== undefined) {
      updatedGeneral = typeof general_details === 'object' && general_details !== null ? JSON.stringify(general_details) : general_details;
    } else if (typeof updatedGeneral === 'object' && updatedGeneral !== null) {
      updatedGeneral = JSON.stringify(updatedGeneral);
    }

    let updatedSport = current.sport_answers;
    if (sport_answers !== undefined) {
      updatedSport = typeof sport_answers === 'object' && sport_answers !== null ? JSON.stringify(sport_answers) : sport_answers;
    } else if (typeof updatedSport === 'object' && updatedSport !== null) {
      updatedSport = JSON.stringify(updatedSport);
    }

    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations 
       SET full_name = ?, email = ?, mobile = ?, payment_status = ?, payment_utr = ?, check_in_date = ?, check_out_date = ?, general_details = ?, sport_answers = ?
       WHERE id = ?`,
      [
        updatedFullName,
        updatedEmail,
        updatedMobile,
        updatedPaymentStatus,
        updatedPaymentUtr,
        updatedCheckIn,
        updatedCheckOut,
        updatedGeneral,
        updatedSport,
        id,
      ]
    );

    res.json({ success: true, message: 'Player details updated successfully.' });
  } catch (error) {
    console.error('Error updating player details:', error);
    res.status(500).json({ success: false, error: error.message || 'Failed to update player details.' });
  }
});

// 3b. Admin Endpoint: Quick Update Registration Tags (Owner, Player, RC Staff, School, Custom)
router.patch('/admin/registrations/:id/tags', requireAnyPermission(['registrations']), async (req, res) => {
  const { id } = req.params;
  const { tags } = req.body;

  if (!Array.isArray(tags)) {
    return res.status(400).json({ success: false, error: 'tags must be an array of strings.' });
  }

  try {
    const [existing] = await db.query(
      `SELECT id, general_details FROM ${RPL_DB}.rpl_registrations WHERE id = ?`,
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: 'Registration not found.' });
    }

    let gen = {};
    try {
      const raw = existing[0].general_details;
      gen = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
    } catch {
      gen = {};
    }

    const seen = new Set();
    const cleanTags = [];
    for (const item of tags) {
      const clean = String(item || '').trim().slice(0, 40);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleanTags.push(clean);
    }

    gen.tags = cleanTags;

    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations SET general_details = ? WHERE id = ?`,
      [JSON.stringify(gen), id]
    );

    res.json({ success: true, tags: cleanTags });
  } catch (error) {
    console.error('Error updating registration tags:', error);
    res.status(500).json({ success: false, error: 'Failed to update tags.' });
  }
});

// 4. Admin Endpoint: Update Payment Status (Quick 1-Click Action)
router.post('/admin/registrations/:id/payment', requireAnyPermission(['registrations', 'transactions']), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['approved', 'rejected', 'pending', 'waitlist'].includes(status)) {
    return res.status(400).json({ error: 'Invalid payment status.' });
  }

  try {
    const [existingRows] = await db.query(
      `SELECT * FROM ${RPL_DB}.rpl_registrations WHERE id = ? LIMIT 1`,
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    const prevRow = existingRows[0];
    const prevStatus = String(prevRow.payment_status || 'pending').toLowerCase();

    let gen = {};
    try {
      gen = typeof prevRow.general_details === 'string' ? JSON.parse(prevRow.general_details || '{}') : (prevRow.general_details || {});
    } catch {
      gen = {};
    }

    // If manually promoting from waitlist -> approved (e.g. offline cash/UPI), ensure Aashray card + room/meal bookings are created
    if (prevStatus === 'waitlist' && status === 'approved') {
      const mobileDigits = String(prevRow.mobile || '').replace(/\D/g, '').slice(-10);
      const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(gen.selectedSports) && gen.selectedSports.includes('spectator'));

      if (!gen.cardNo && mobileDigits) {
        try {
          const cardNo = await ensureGuestCard({
            fullName: prevRow.full_name,
            mobile: mobileDigits,
            email: prevRow.email,
            gender: gen.gender || 'Male',
            dob: gen.dateOfBirth || null,
            centre: gen.centre || 'Mumbai',
            photoUrl: isSpectator ? null : (prevRow.player_photo_url || null),
            referrerCardNo: gen.referrerCardNo || null,
          });
          if (cardNo) gen.cardNo = cardNo;
        } catch (cardErr) {
          console.warn('Manual waitlist approval card creation warning:', cardErr.message);
        }
      }

      try {
        const hasStay = isSpectator
          ? (gen.accommodationRequired === 'Yes' || gen.spectatorOption === 'with-stay')
          : (gen.accommodationRequired === 'Yes');
        const shouldBookMeals = !isSpectator || hasStay;
        await processAccommodationBooking({
          cardno: gen.cardNo || null,
          fullName: prevRow.full_name,
          email: prevRow.email,
          mobile: prevRow.mobile,
          centre: gen.centre || 'Mumbai',
          gender: gen.gender || 'Male',
          checkInDate: prevRow.check_in_date || gen.checkInDate || '2026-12-25',
          checkOutDate: prevRow.check_out_date || gen.checkOutDate || '2026-12-27',
          accommodationRequired: hasStay ? 'Yes' : 'No',
          spectatorOption: gen.spectatorOption,
          registrationType: isSpectator ? 'spectator' : 'player',
          foodPreference: gen.foodPreference || 'Regular',
          bookMeals: shouldBookMeals,
        });
      } catch (accErr) {
        console.warn('Manual waitlist approval accommodation warning:', accErr.message);
      }

      gen.promotedAt = gen.promotedAt || new Date().toISOString();
    }

    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations SET payment_status = ?, general_details = ? WHERE id = ?`,
      [status, JSON.stringify(gen), id]
    );

    res.json({ success: true, message: `Payment status updated to ${status}.` });
  } catch (error) {
    console.error('Error updating payment status:', error);
    res.status(500).json({ error: 'Failed to update payment status' });
  }
});

// 4b. Admin Endpoint: Promote Player from Waitlist (waitlist -> pending to unlock Razorpay payment)
router.post('/admin/registrations/:id/promote', requireAnyPermission(['registrations']), async (req, res) => {
  const { id } = req.params;
  try {
    const [existingRows] = await db.query(
      `SELECT id, full_name, mobile, payment_status, general_details FROM ${RPL_DB}.rpl_registrations WHERE id = ? LIMIT 1`,
      [id]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Registration not found.' });
    }

    const row = existingRows[0];
    let gen = {};
    try {
      gen = typeof row.general_details === 'string' ? JSON.parse(row.general_details || '{}') : (row.general_details || {});
    } catch {
      gen = {};
    }

    gen.promotedAt = new Date().toISOString();
    gen.promotedBy = req.user?.username || 'admin';

    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations SET payment_status = 'pending', general_details = ? WHERE id = ?`,
      [JSON.stringify(gen), id]
    );

    res.json({
      success: true,
      message: `${row.full_name} promoted from waitlist! Payment is now unlocked.`,
      payment_status: 'pending',
    });
  } catch (error) {
    console.error('Error promoting waitlisted player:', error);
    res.status(500).json({ success: false, error: 'Failed to promote waitlisted player.' });
  }
});

// 4c. Admin Endpoints: Registration Mode Settings (open | waitlist | closed)
router.get('/admin/registration/settings', requireAnyPermission(['registrations', 'dashboard']), async (req, res) => {
  try {
    const settings = await getRegistrationSettings();
    res.json({ success: true, settings });
  } catch (error) {
    console.error('Error fetching registration settings:', error);
    res.status(500).json({ success: false, error: 'Failed to load registration settings.' });
  }
});

router.put('/admin/registration/settings', requireAnyPermission(['registrations']), async (req, res) => {
  try {
    const {
      player_registration_mode,
      waitlist_banner_message,
      closed_message,
      spectator_registration_mode,
      spectator_waitlist_banner_message,
      spectator_closed_message,
      allow_form_edits,
      edit_cutoff_at,
    } = req.body || {};
    const settings = await updateRegistrationSettings({
      player_registration_mode,
      waitlist_banner_message,
      closed_message,
      spectator_registration_mode,
      spectator_waitlist_banner_message,
      spectator_closed_message,
      allow_form_edits,
      edit_cutoff_at,
    });
    res.json({ success: true, settings });
  } catch (error) {
    console.error('Error updating registration settings:', error);
    res.status(400).json({ success: false, error: error.message || 'Failed to update registration settings.' });
  }
});

// 5. Admin Endpoint: Archive / Unarchive Registration
router.post('/admin/registrations/:id/archive', requireAnyPermission(['registrations']), async (req, res) => {
  const { id } = req.params;
  const shouldArchive = req.body.is_archived !== undefined ? Boolean(req.body.is_archived) : true;

  try {
    const [existing] = await db.query(`SELECT * FROM ${RPL_DB}.rpl_registrations WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: 'Registration not found.' });
    }

    const reg = existing[0];
    let gen = {};
    try {
      gen = typeof reg.general_details === 'string' ? JSON.parse(reg.general_details || '{}') : (reg.general_details || {});
    } catch (e) {
      gen = {};
    }

    const cardNos = new Set();
    if (gen.cardNo) cardNos.add(String(gen.cardNo).trim());

    const cleanMobile = (reg.mobile || '').replace(/\D/g, '');
    const mob10 = cleanMobile.length > 10 ? cleanMobile.slice(-10) : cleanMobile;

    if (mob10) {
      const [cards] = await db.query(
        `SELECT cardno FROM ${AASHRAY_DB}.card_db WHERE mobno = ? OR mobno LIKE ? OR LPAD(cardno, 10, '0') = LPAD(?, 10, '0')`,
        [mob10, `%${mob10}`, gen.cardNo || '']
      );
      cards.forEach((c) => cardNos.add(String(c.cardno)));
    }

    const cardList = Array.from(cardNos).filter(Boolean);

    if (shouldArchive) {
      gen.isArchived = true;
      gen.archivedAt = new Date().toISOString();

      await db.query(
        `UPDATE ${RPL_DB}.rpl_registrations 
         SET is_archived = TRUE, archived_at = NOW(), general_details = ? 
         WHERE id = ?`,
        [JSON.stringify(gen), id]
      );

      let cancelledBookingsCount = 0;
      let cancelledFoodCount = 0;
      let cancelledTransactionsCount = 0;

      try {
        const [rplTxRes] = await db.query(
          `UPDATE ${RPL_DB}.rpl_transactions 
           SET status = 'cancelled', updatedAt = NOW() 
           WHERE bookingid = ? OR cardno IN (?)`,
          [id, cardList.length > 0 ? cardList : ['NONE']]
        );
        cancelledTransactionsCount += rplTxRes.affectedRows || 0;
      } catch (rplTxErr) {
        console.warn('[RPL Archive] Notice updating RPL.rpl_transactions:', rplTxErr.message);
      }

      if (cardList.length > 0) {
        try {
          const [bookRes] = await db.query(
            `UPDATE ${AASHRAY_DB}.room_booking 
             SET status = 'cancelled', updatedAt = NOW() 
             WHERE cardno IN (?) 
               AND checkin = '2026-12-25' AND checkout = '2026-12-27'`,
            [cardList]
          );
          cancelledBookingsCount = bookRes.affectedRows || 0;
        } catch (bookErr) {
          console.warn('[RPL Archive] Notice updating room_booking:', bookErr.message);
        }

        try {
          const [foodRes] = await db.query(
            `UPDATE ${AASHRAY_DB}.food_db 
             SET breakfast = 0, lunch = 0, dinner = 0, updatedBy = 'RPL_CANCEL', updatedAt = NOW() 
             WHERE cardno IN (?) AND date IN ('2026-12-25', '2026-12-26', '2026-12-27')`,
            [cardList]
          );
          cancelledFoodCount = foodRes.affectedRows || 0;
        } catch (foodErr) {
          console.warn('[RPL Archive] Notice updating food_db:', foodErr.message);
        }

        try {
          const [txRes] = await db.query(
            `UPDATE ${AASHRAY_DB}.transactions 
             SET status = 'cancelled', updatedAt = NOW() 
             WHERE cardno IN (?) AND (updatedBy IN ('RPL', 'RPL_APP') OR description LIKE '%RPL%')`,
            [cardList]
          );
          cancelledTransactionsCount += txRes.affectedRows || 0;
        } catch (txErr) {
          console.warn('[RPL Archive] Notice updating aashray.transactions:', txErr.message);
        }
      }

      console.log(`[RPL ARCHIVE] Registration "${reg.full_name}" (${id}) moved to archive. Cancelled ${cancelledBookingsCount} room bookings, ${cancelledFoodCount} meals, and ${cancelledTransactionsCount} transactions.`);

      return res.json({
        success: true,
        message: `Player "${reg.full_name}" has been moved to archive. Room, meal, and kit allocations have been set to cancelled.`,
        is_archived: true,
        archived_at: new Date().toISOString(),
        released: {
          room_bookings: cancelledBookingsCount,
          meals: cancelledFoodCount,
          transactions: cancelledTransactionsCount,
        }
      });
    } else {
      // Unarchive
      gen.isArchived = false;
      delete gen.archivedAt;

      await db.query(
        `UPDATE ${RPL_DB}.rpl_registrations 
         SET is_archived = FALSE, archived_at = NULL, general_details = ? 
         WHERE id = ?`,
        [JSON.stringify(gen), id]
      );

      try {
        await db.query(
          `UPDATE ${RPL_DB}.rpl_transactions 
           SET status = 'completed', updatedAt = NOW() 
           WHERE bookingid = ? OR cardno IN (?)`,
          [id, cardList.length > 0 ? cardList : ['NONE']]
        );
      } catch (rplTxErr) {
        console.warn('[RPL Unarchive] Notice restoring RPL.rpl_transactions:', rplTxErr.message);
      }

      const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(gen.selectedSports) && gen.selectedSports.includes('spectator'));
      const hasStay = isSpectator ? (gen.accommodationRequired === 'Yes' || gen.spectatorOption === 'with-stay') : (gen.accommodationRequired === 'Yes');
      const shouldBookMeals = !isSpectator || hasStay;

      let accommodationRestored = null;
      if (hasStay || shouldBookMeals) {
        try {
          accommodationRestored = await processAccommodationBooking({
            cardno: gen.cardNo || null,
            fullName: reg.full_name,
            email: reg.email,
            mobile: reg.mobile,
            centre: gen.centre || 'Mumbai',
            gender: gen.gender || 'Male',
            checkInDate: reg.check_in_date || gen.checkInDate || '2026-12-25',
            checkOutDate: reg.check_out_date || gen.checkOutDate || '2026-12-27',
            accommodationRequired: hasStay ? 'Yes' : 'No',
            spectatorOption: gen.spectatorOption,
            registrationType: isSpectator ? 'spectator' : 'player',
            foodPreference: gen.foodPreference || 'Regular',
            bookMeals: shouldBookMeals,
          });
        } catch (accErr) {
          console.error('[RPL UNARCHIVE] Error restoring accommodation/meals:', accErr);
        }
      }

      console.log(`[RPL UNARCHIVE] Registration "${reg.full_name}" (${id}) restored to active.`);

      return res.json({
        success: true,
        message: `Player "${reg.full_name}" has been restored to active status.`,
        is_archived: false,
        accommodation: accommodationRestored,
      });
    }
  } catch (error) {
    console.error('Error toggling archive status:', error);
    res.status(500).json({ success: false, error: error.message || 'Failed to update archive status.' });
  }
});

// Fallback DELETE route (redirected to safe archive)
router.delete('/admin/registrations/:id', requireSuperAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const [existing] = await db.query(`SELECT * FROM ${RPL_DB}.rpl_registrations WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, error: 'Registration not found.' });
    }
    const reg = existing[0];
    let gen = {};
    try {
      gen = typeof reg.general_details === 'string' ? JSON.parse(reg.general_details || '{}') : (reg.general_details || {});
    } catch (e) {
      gen = {};
    }
    gen.isArchived = true;
    gen.archivedAt = new Date().toISOString();

    await db.query(
      `UPDATE ${RPL_DB}.rpl_registrations SET is_archived = TRUE, archived_at = NOW(), general_details = ? WHERE id = ?`,
      [JSON.stringify(gen), id]
    );

    res.json({
      success: true,
      message: `Registration "${reg.full_name}" moved to archive safely.`,
      is_archived: true,
    });
  } catch (error) {
    console.error('Error in delete/archive handler:', error);
    res.status(500).json({ success: false, error: 'Failed to archive registration.' });
  }
});

// 6. Admin Endpoint: Accommodation Stay List & Room Bookings
router.get('/admin/accommodation', requireAnyPermission(['accommodation']), async (req, res) => {
  try {
    const [regs] = await db.query(`
      SELECT r.id, r.full_name, r.mobile, r.email, r.payment_status, r.check_in_date, r.check_out_date, r.general_details, r.is_archived
      FROM ${RPL_DB}.rpl_registrations r
      ORDER BY r.submitted_at DESC
    `);

    const [bookings] = await db.query(`
      SELECT bookingid, cardno, roomno, checkin, checkout, nights, status, updatedBy, createdAt
      FROM ${AASHRAY_DB}.room_booking
      WHERE checkin >= '2026-12-24'
        AND checkin <= '2026-12-28'
        AND LOWER(COALESCE(status, '')) NOT IN ('admin cancelled', 'cancelled', 'checkedout')
      ORDER BY createdAt DESC
    `);

    const seenMobiles = new Set();
    const uniqueRegs = [];
    for (const r of regs) {
      const rawDigits = (r.mobile || '').replace(/\D/g, '');
      const key = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;
      const lookupKey = key || r.id;
      if (!seenMobiles.has(lookupKey)) {
        seenMobiles.add(lookupKey);
        uniqueRegs.push(r);
      }
    }

    const activeRegs = uniqueRegs.filter((r) => {
      let gen = {};
      try {
        gen = typeof r.general_details === 'string' ? JSON.parse(r.general_details || '{}') : (r.general_details || {});
      } catch (e) {
        gen = {};
      }
      const pStatus = String(r.payment_status || 'pending').toLowerCase();
      return !r.is_archived && !gen.isArchived && pStatus !== 'waitlist';
    });

    const accommodationList = activeRegs
      .map((r) => {
        let gen = {};
        try {
          gen = typeof r.general_details === 'string' ? JSON.parse(r.general_details || '{}') : (r.general_details || {});
        } catch (e) {
          gen = {};
        }

        const userCardNo = gen.cardNo || null;
        const cleanMobile = (r.mobile || '').replace(/\D/g, '');
        const fallbackCardNo = `RPL_${cleanMobile}`;

        const userBookings = bookings.filter(
          (b) => (userCardNo && b.cardno === userCardNo) || b.cardno === fallbackCardNo || (b.cardno && b.cardno.includes(cleanMobile.slice(-6)))
        );

        return {
          registration_id: r.id,
          full_name: r.full_name,
          mobile: r.mobile,
          email: r.email,
          centre: gen.centre || 'Unspecified',
          gender: gen.gender || 'Male',
          accommodationRequired: gen.accommodationRequired || 'No',
          check_in_date: r.check_in_date,
          check_out_date: r.check_out_date,
          bookings: userBookings,
        };
      })
      .filter((r) => r.accommodationRequired === 'Yes');

    res.json({ success: true, data: accommodationList });
  } catch (error) {
    console.error('Error fetching accommodation stays:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch accommodation data.' });
  }
});

// 6b. Admin Endpoint: Combined Room & Food Booking Export
router.get('/admin/export/room-food', requireAnyPermission(['accommodation']), async (req, res) => {
  try {
    const [regs] = await db.query(`
      SELECT r.id, r.full_name, r.mobile, r.email, r.payment_status, r.check_in_date, r.check_out_date, r.general_details, r.is_archived
      FROM ${RPL_DB}.rpl_registrations r
      ORDER BY r.submitted_at DESC
    `);

    const [roomBookings] = await db.query(`
      SELECT bookingid, cardno, roomno, DATE_FORMAT(checkin, '%Y-%m-%d') as checkin, DATE_FORMAT(checkout, '%Y-%m-%d') as checkout, nights, status, updatedBy
      FROM ${AASHRAY_DB}.room_booking
      WHERE checkin >= '2026-12-20' AND checkout <= '2026-12-31'
        AND LOWER(COALESCE(status, '')) NOT IN ('admin cancelled', 'cancelled', 'checkedout')
      ORDER BY checkin ASC
    `);

    const [foodBookings] = await db.query(`
      SELECT cardno, DATE_FORMAT(date, '%Y-%m-%d') as date, breakfast, lunch, dinner, spicy, updatedBy
      FROM ${AASHRAY_DB}.food_db
      WHERE date BETWEEN '2026-12-25' AND '2026-12-27'
    `);

    const roomByCard = new Map();
    for (const b of roomBookings) {
      if (!roomByCard.has(b.cardno)) roomByCard.set(b.cardno, []);
      roomByCard.get(b.cardno).push(b);
    }

    const foodByCard = new Map();
    for (const f of foodBookings) {
      if (!foodByCard.has(f.cardno)) foodByCard.set(f.cardno, {});
      foodByCard.get(f.cardno)[f.date] = f;
    }

    const seenMobiles = new Set();
    const rows = [];
    for (const r of regs) {
      const rawDigits = (r.mobile || '').replace(/\D/g, '');
      const key = (rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits) || r.id;
      if (seenMobiles.has(key)) continue;
      seenMobiles.add(key);

      let gen = {};
      try { gen = typeof r.general_details === 'string' ? JSON.parse(r.general_details || '{}') : (r.general_details || {}); } catch {}
      const pStatus = String(r.payment_status || 'pending').toLowerCase();
      if (r.is_archived || gen.isArchived || pStatus === 'waitlist') continue;

      const cardNo = gen.cardNo || '';
      const rbs = roomByCard.get(cardNo) || [];
      const fbs = foodByCard.get(cardNo) || {};
      const f25 = fbs['2026-12-25'];
      const f26 = fbs['2026-12-26'];
      const f27 = fbs['2026-12-27'];

      rows.push({
        full_name: r.full_name,
        mobile: r.mobile,
        centre: gen.centre || 'Unspecified',
        gender: gen.gender || 'Male',
        cardNo,
        payment_status: r.payment_status || 'pending',
        accommodationRequired: gen.accommodationRequired || 'No',
        room_booking_id: rbs.map((b) => b.bookingid).join(' | '),
        room_no: rbs.map((b) => b.roomno || 'NA').join(' | '),
        checkin: rbs.map((b) => b.checkin).join(' | '),
        checkout: rbs.map((b) => b.checkout).join(' | '),
        room_status: rbs.map((b) => b.status).join(' | '),
        food_dec_25: f25 ? `B:${f25.breakfast} L:${f25.lunch} D:${f25.dinner}` : 'None',
        food_dec_26: f26 ? `B:${f26.breakfast} L:${f26.lunch} D:${f26.dinner}` : 'None',
        food_dec_27: f27 ? `B:${f27.breakfast} L:${f27.lunch} D:${f27.dinner}` : 'None',
        food_spicy: f25 ? (f25.spicy ? 'Yes' : 'No') : '',
        food_updated_by: f25?.updatedBy || f26?.updatedBy || f27?.updatedBy || '',
      });
    }

    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error exporting room & food bookings:', error);
    res.status(500).json({ success: false, error: 'Failed to export room & food bookings.' });
  }
});

// 7. Admin Endpoint: Manual Room Number Assignment
router.post('/admin/accommodation/assign', requireAnyPermission(['accommodation']), async (req, res) => {
  const { bookingid, roomno } = req.body;

  if (!bookingid || !roomno) {
    return res.status(400).json({ success: false, error: 'bookingid and roomno are required.' });
  }

  try {
    const cleanRoomNo = String(roomno).trim().toUpperCase();

    const [result] = await db.query(
      `UPDATE ${AASHRAY_DB}.room_booking SET roomno = ?, status = 'pending checkin', updatedAt = NOW() WHERE bookingid = ?`,
      [cleanRoomNo, bookingid]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }

    res.json({ success: true, message: `Room "${cleanRoomNo}" assigned successfully!` });
  } catch (error) {
    if (error.code === 'ER_BAD_DB_ERROR' || error.code === 'ER_NO_SUCH_TABLE') {
      return res.status(404).json({ success: false, error: 'Booking not found.' });
    }
    console.error('Error assigning room:', error);
    res.status(500).json({ success: false, error: 'Failed to assign room number.' });
  }
});

// 7b. Admin Endpoint: Bulk Room Number Assignment
router.post('/admin/accommodation/bulk-assign', requireAnyPermission(['accommodation']), async (req, res) => {
  const { assignments } = req.body;
  if (!Array.isArray(assignments) || assignments.length === 0) {
    return res.status(400).json({ success: false, error: 'No room assignments provided.' });
  }

  try {
    let updatedCount = 0;
    for (const item of assignments) {
      const bookingid = String(item?.bookingid || '').trim();
      const rawRoom = String(item?.roomno || '').trim().toUpperCase();
      if (!bookingid || !rawRoom || rawRoom === 'NA' || rawRoom === 'UNASSIGNED' || rawRoom === 'RPL_UNASSIGNED') {
        continue;
      }
      const [result] = await db.query(
        `UPDATE ${AASHRAY_DB}.room_booking SET roomno = ?, status = 'pending checkin', updatedAt = NOW() WHERE bookingid = ?`,
        [rawRoom, bookingid]
      );
      if (result.affectedRows > 0) updatedCount++;
    }

    res.json({ success: true, updatedCount, message: `Updated ${updatedCount} room assignment(s).` });
  } catch (error) {
    console.error('Error bulk assigning rooms:', error);
    res.status(500).json({ success: false, error: 'Failed to bulk assign room numbers.' });
  }
});

// 7c. Admin Endpoint: Publish Public /stay Allocations List (standalone table, no roomdb FK)
router.post('/admin/stay/upload', requireAnyPermission(['accommodation']), async (req, res) => {
  const { entries } = req.body;
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ success: false, error: 'No stay entries provided.' });
  }

  let conn;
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

    conn = await db.getConnection();
    await conn.beginTransaction();
    await conn.query(`DELETE FROM ${RPL_DB}.rpl_stay_allocations`);

    const values = entries
      .map((e) => [
        String(e?.name || '').trim(),
        String(e?.centre || '').trim(),
        String(e?.gender || '').trim(),
        String(e?.roomNo || 'NA').trim() || 'NA',
        String(e?.checkin || '2026-12-25').trim() || '2026-12-25',
        String(e?.checkout || '2026-12-27').trim() || '2026-12-27',
        String(e?.status || 'confirmed').trim() || 'confirmed',
      ])
      .filter((row) => row[0].length > 0);

    if (values.length > 0) {
      await conn.query(
        `INSERT INTO ${RPL_DB}.rpl_stay_allocations (name, centre, gender, room_no, checkin, checkout, status) VALUES ?`,
        [values]
      );
    }

    await conn.commit();
    res.json({ success: true, count: values.length, message: `Published ${values.length} stay record(s) to /stay.` });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('Error publishing stay list:', error);
    res.status(500).json({ success: false, error: 'Failed to publish stay allocations.' });
  } finally {
    if (conn) conn.release();
  }
});

// 7d. Admin Endpoint: Update or insert a single room in rpl_stay_allocations (no roomdb FK)
router.put('/admin/stay/update', requireAnyPermission(['accommodation']), async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const roomNo = String(req.body?.roomNo || 'NA').trim() || 'NA';
  const centre = String(req.body?.centre || '').trim();
  const gender = String(req.body?.gender || '').trim();
  const checkin = String(req.body?.checkin || '2026-12-25').trim() || '2026-12-25';
  const checkout = String(req.body?.checkout || '2026-12-27').trim() || '2026-12-27';
  const status = roomNo.toUpperCase() === 'NA' ? 'pending allocation' : String(req.body?.status || 'confirmed').trim();

  if (!name) {
    return res.status(400).json({ success: false, error: 'Guest name is required.' });
  }

  try {
    const [existing] = await db.query(
      `SELECT id FROM ${RPL_DB}.rpl_stay_allocations WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1`,
      [name]
    );
    if (existing.length > 0) {
      await db.query(
        `UPDATE ${RPL_DB}.rpl_stay_allocations SET room_no = ?, status = ? WHERE id = ?`,
        [roomNo, status, existing[0].id]
      );
    } else {
      await db.query(
        `INSERT INTO ${RPL_DB}.rpl_stay_allocations (name, centre, gender, room_no, checkin, checkout, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [name, centre, gender, roomNo, checkin, checkout, status]
      );
    }
    res.json({ success: true, message: `Updated ${name} → ${roomNo}` });
  } catch (error) {
    console.error('Error updating stay room:', error);
    res.status(500).json({ success: false, error: 'Failed to update stay room.' });
  }
});

// 8. Admin Endpoint: Razorpay Transactions & Payment Reconciliation
router.get('/admin/transactions', requireAnyPermission(['transactions']), async (req, res) => {
  try {
    const { status, search, limit = 500, offset = 0 } = req.query;

    let query = `
      SELECT 
        t.id,
        t.cardno,
        t.bookingid,
        t.category,
        t.amount,
        t.discount,
        t.upi_ref,
        t.description,
        t.status,
        t.updatedBy,
        t.createdAt,
        t.updatedAt,
        t.razorpay_order_id,
        r.full_name AS player_name,
        r.mobile AS player_mobile,
        r.email AS player_email,
        r.is_archived,
        r.payment_status AS registration_payment_status
      FROM ${RPL_DB}.rpl_transactions t
      INNER JOIN ${RPL_DB}.rpl_registrations r ON t.bookingid = r.id
      WHERE 1=1
    `;
    const params = [];

    if (status === 'archived') {
      query += ` AND (r.is_archived = 1 OR r.email LIKE '%@example.com' OR r.email LIKE '%@test.com' OR JSON_EXTRACT(r.general_details, '$.isArchived') = true)`;
    } else {
      // Exclude archived and test entries by default
      query += ` AND COALESCE(r.is_archived, 0) = 0 AND COALESCE(r.email, '') NOT LIKE '%@example.com' AND COALESCE(r.email, '') NOT LIKE '%@test.com' AND COALESCE(JSON_EXTRACT(r.general_details, '$.isArchived'), false) = false`;

      if (status && status !== 'all') {
        if (status === 'failed') {
          query += ` AND (t.status = 'failed' OR t.status = 'cancelled')`;
        } else {
          query += ` AND t.status = ?`;
          params.push(status);
        }
      }
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query += ` AND (t.razorpay_order_id LIKE ? OR t.upi_ref LIKE ? OR t.description LIKE ? OR r.full_name LIKE ? OR r.mobile LIKE ?)`;
      params.push(term, term, term, term, term);
    }

    query += ` ORDER BY t.id DESC LIMIT ? OFFSET ?`;
    params.push(Number(limit) || 500, Number(offset) || 0);

    const [transactions] = await db.query(query, params);

    // Summary stats for fast reconciliation badges (calculated ONLY on real active transactions with matching registration)
    const [summaryRows] = await db.query(`
      SELECT 
        t.status, 
        COUNT(*) as count, 
        COALESCE(SUM(t.amount), 0) as total_amount 
      FROM ${RPL_DB}.rpl_transactions t
      INNER JOIN ${RPL_DB}.rpl_registrations r ON t.bookingid = r.id
      WHERE COALESCE(r.is_archived, 0) = 0
        AND COALESCE(r.email, '') NOT LIKE '%@example.com'
        AND COALESCE(r.email, '') NOT LIKE '%@test.com'
        AND COALESCE(JSON_EXTRACT(r.general_details, '$.isArchived'), false) = false
      GROUP BY t.status
    `);

    const summary = {
      completed: { count: 0, amount: 0 },
      pending: { count: 0, amount: 0 },
      failed: { count: 0, amount: 0 },
      total_count: 0,
      total_completed_amount: 0,
    };

    summaryRows.forEach(row => {
      summary.total_count += Number(row.count);
      if (row.status === 'completed') {
        summary.completed = { count: Number(row.count), amount: Number(row.total_amount) };
        summary.total_completed_amount = Number(row.total_amount);
      } else if (row.status === 'pending') {
        summary.pending = { count: Number(row.count), amount: Number(row.total_amount) };
      } else if (row.status === 'failed' || row.status === 'cancelled') {
        summary.failed.count += Number(row.count);
        summary.failed.amount += Number(row.total_amount);
      }
    });

    res.json({
      success: true,
      count: transactions.length,
      summary,
      transactions,
    });
  } catch (error) {
    console.error('Error fetching admin transactions:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch transaction records.' });
  }
});

export default router;
