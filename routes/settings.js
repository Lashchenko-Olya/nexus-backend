const express = require('express');
const router = express.Router();
const Settings = require('../models/Settings');

// Отримати налаштування
router.get('/', async (req, res) => {
    try {
        let s = await Settings.findOne({ id: 'global_config' });
        if (!s) {
            s = await Settings.create({ id: 'global_config', autoApprove: false, blockComments: false });
        }
        res.json(s);
    } catch (err) {
        res.status(500).json(err);
    }
});

// Оновити налаштування
router.put('/update', async (req, res) => {
    try {
        // upsert: true дозволяє створити запис, якщо його немає
        const updated = await Settings.findOneAndUpdate(
            { id: 'global_config' },
            req.body,
            { new: true, upsert: true }
        );
        res.json(updated);
    } catch (err) {
        res.status(500).json(err);
    }
});

module.exports = router;