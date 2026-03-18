const express = require('express');
const router = express.Router();
const Comment = require('../models/Comment');
const Game = require('../models/Game');
const Settings = require('../models/Settings');

// Функція для перерахунку середнього рейтингу
async function updateGameAverageRating(gameId) {
    try {
        const comments = await Comment.find({
            gameId: gameId,
            rating: { $gt: 0 },
            status: 'Опубліковано'
        });

        let avgRating = 0;
        if (comments.length > 0) {
            const sum = comments.reduce((acc, c) => acc + c.rating, 0);
            avgRating = parseFloat((sum / comments.length).toFixed(1));
        }

        await Game.findByIdAndUpdate(gameId, { rating: avgRating });
    } catch (err) {
        console.error("Помилка перерахунку рейтингу:", err);
    }
}

// --- РОУТИ ---

router.get('/all-count', async (req, res) => {
    try {
        const count = await Comment.countDocuments();
        res.json({ count });
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// 🔥 ВИПРАВЛЕНО: Повернуто захист для Адмінки (якщо битий юзер - адмінка не впаде)
// Список для адмінки (з усіма даними, відсортований і обмежений)
router.get('/all-admin', async (req, res) => {
    try {
        // 1. .sort({ _id: -1 }) — сортує від найновіших до найстаріших (в MongoDB _id містить час створення)
        // 2. .limit(100) — завантажує тільки 100 останніх коментарів (щоб не засмічувати пам'ять)
        const comments = await Comment.find()
            .sort({ _id: -1 })
            .limit(100)
            .populate('userId', 'nickname avatar')
            .populate('gameId', 'title')
            .catch(err => {
                console.log("Populate не спрацював, віддаю без нього");
                return Comment.find().sort({ _id: -1 }).limit(100);
            });

        res.json(comments);
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

router.put('/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        const comment = await Comment.findByIdAndUpdate(req.params.id, { status }, { new: true });

        if (comment) await updateGameAverageRating(comment.gameId);
        res.json(comment);
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// 🔥 ВИПРАВЛЕНО: Віддаємо всі коментарі, бо React сам відфільтрує (щоб автор бачив свій)
router.get('/:gameId', async (req, res) => {
    try {
        // Ми прибрали фільтр status: 'Опубліковано', тепер сервер віддає всі коменти гри
        const comments = await Comment.find({ gameId: req.params.gameId }).sort({ date: -1 });
        res.json(comments);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Додати новий коментар
router.post('/add', async (req, res) => {
    try {
        const { userId, gameId, nickname, avatar, text, rating } = req.body;

        const config = await Settings.findOne({ id: 'global_config' });

        // 🛠 ДІАГНОСТИКА: Це виведеться в консоль сервера, коли ти напишеш коментар
        console.log("=== НОВИЙ КОМЕНТАР ===");
        console.log("Налаштування автопублікації в базі:", config ? config.autoApprove : "НЕМАЄ КОНФІГУ");

        if (config && config.blockComments) {
            return res.status(403).json({ message: "Коментарі тимчасово вимкнені" });
        }

        // Якщо autoApprove = true, відразу публікуємо
        const isAutoApprove = config && config.autoApprove === true;

        const newComment = new Comment({
            userId, gameId, nickname, avatar, text, rating,
            status: isAutoApprove ? 'Опубліковано' : 'На перевірці'
        });

        const savedComment = await newComment.save();

        if (savedComment.status === 'Опубліковано') {
            await updateGameAverageRating(gameId);
        }

        res.status(201).json(savedComment);
    } catch (err) {
        console.error("Помилка додавання:", err);
        res.status(400).json({ message: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const comment = await Comment.findByIdAndDelete(req.params.id);
        if (comment) await updateGameAverageRating(comment.gameId);
        res.json({ message: "Коментар видалено" });
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// Швидке збереження оцінки (ти просила не видаляти)
router.post('/save-rating', async (req, res) => {
    const { gameId, nickname, rating } = req.body;
    try {
        const result = await Comment.updateMany(
            { gameId, nickname },
            { $set: { rating: rating } }
        );

        if (result.matchedCount === 0) {
            const newReview = new Comment({ gameId, nickname, rating, text: "" });
            await newReview.save();
        }

        await updateGameAverageRating(gameId);
        res.json({ success: true, message: "Оцінку оновлено всюди" });
    } catch (err) {
        res.status(500).json(err);
    }
});

module.exports = router;