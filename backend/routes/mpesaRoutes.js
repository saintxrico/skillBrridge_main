const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  initiateSTKPush,
  mpesaCallback,
  getMyPayments,
} = require('../controllers/mpesaController');

router.post('/stkpush', protect, initiateSTKPush);
router.post('/callback', mpesaCallback);
router.get('/my-payments', protect, getMyPayments);

module.exports = router;
