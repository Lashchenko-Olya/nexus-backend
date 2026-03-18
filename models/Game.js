const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
    title: { type: String, required: true },
    year: { type: String, required: true }, // Рік випуску
    developer: { type: String, default: "Студія не вказана" },
    genre: { type: String, required: true }, // Жанр (з поля tags)
    img: { type: String, required: true }, // Вертикальний постер
    background: { type: String, default: '' }, // Горизонтальний фон

    // Додаткові поля з твоєї модалки
    shortDesc: { type: String, default: '' },
    longDesc: { type: String, default: '' },
    sysReq: { type: String, default: '' },
    isTrending: { type: Boolean, default: false },
    likes: { type: Number, default: 0 },
    views: { type: Number, default: 0 }, // Одразу додамо і для переглядів на майбутнє
    isRecommended: { type: Boolean, default: false },

    // Посилання на магазини
    steamLink: { type: String, default: '' },
    epicLink: { type: String, default: '' },
    psLink: { type: String, default: '' },
    xboxLink: { type: String, default: '' },
    category: [{ type: String, enum: ['trends', 'recommended'] }],
    rating: { type: Number, default: 0 },
}, {
    timestamps: true
});

module.exports = mongoose.models.Game || mongoose.model('Game', gameSchema);