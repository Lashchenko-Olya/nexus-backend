const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
    id: { type: String, default: 'global_config' }, // Один документ для всього сайту
    maintenance: { type: Boolean, default: false },
    blockReg: { type: Boolean, default: false },
    autoApprove: { type: Boolean, default: false },
    blockComments: { type: Boolean, default: false }
});

module.exports = mongoose.model('Settings', SettingsSchema);