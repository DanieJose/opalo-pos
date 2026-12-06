const express = require('express');
const router = express.Router();
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  clearReadNotifications
} = require('../controllers/notification.controller');
const { verifyToken } = require('../middlewares/auth.middleware');

router.use(verifyToken);

router.get('/', getNotifications);
router.patch('/leer-todas', markAllAsRead);
router.patch('/:id/leer', markAsRead);
router.delete('/limpiar', clearReadNotifications);

module.exports = router;
