const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcryptjs');

// Імпортуємо моделі один раз зверху
const User = require('../models/User');
const Game = require('../models/Game'); // Переконайся, що файл існує!

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

// === 1. ОНОВЛЕННЯ ПРОФІЛЮ ===
router.post('/update-images', upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), async (req, res) => {
    try {
        const { oldNickname, newNickname, firstName, lastName, gender, country } = req.body;

        if (newNickname && newNickname !== oldNickname) {
            const existingUser = await User.findOne({ nickname: newNickname });
            if (existingUser) return res.status(400).json({ message: "Цей нікнейм вже зайнятий!" });
        }

        let updateData = {
            firstName: firstName || '',
            lastName: lastName || '',
            gender: gender || '',
            country: country || ''
        };

        if (newNickname) updateData.nickname = newNickname;
        if (req.files?.avatar) updateData.avatar = 'https://nexus-api-server-9g9o.onrender.com/uploads/' + req.files.avatar[0].filename;
        if (req.files?.banner) updateData.banner = 'https://nexus-api-server-9g9o.onrender.com/uploads/' + req.files.banner[0].filename;

        const updatedUser = await User.findOneAndUpdate(
            { nickname: oldNickname },
            { $set: updateData },
            { new: true }
        ).select('-password');

        if (!updatedUser) return res.status(404).json({ message: "Користувача не знайдено" });

        res.json({ message: "Профіль оновлено!", user: updatedUser });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 2. ЗМІНА ПАРОЛЯ ===
router.post('/change-password', async (req, res) => {
    try {
        const { nickname, newPassword } = req.body;
        const user = await User.findOne({ nickname });
        if (!user) return res.status(404).json({ message: "Користувача не знайдено" });

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        res.json({ message: "Пароль успішно змінено!" });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 3. ОНОВЛЕННЯ ПЛАТФОРМ ===
router.post('/update-platforms', async (req, res) => {
    try {
        const { nickname, platforms } = req.body;
        const user = await User.findOneAndUpdate(
            { nickname },
            { $set: { platforms } },
            { new: true }
        ).select('-password');

        if (!user) return res.status(404).json({ message: "Юзера не знайдено" });
        res.json({ user });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 4. ДОДАВАННЯ ГРИ В СПИСОК (Liked, Played тощо) ===
router.post('/add-game', async (req, res) => {
    try {
        const { nickname, gameId, title, year, genre, img, status } = req.body;
        const user = await User.findOne({ nickname });
        if (!user) return res.status(404).json({ message: "Юзера не знайдено" });

        const gameIdStr = String(gameId);
        const idx = user.games.findIndex(g => String(g.gameId) === gameIdStr);

        if (status === 'remove') {
            if (idx !== -1) user.games.splice(idx, 1);
        } else {
            if (idx !== -1) user.games[idx].status = status;
            else user.games.push({ gameId: gameIdStr, title, year, genre, img, status });
        }

        user.markModified('games');
        const updatedUser = await user.save();
        res.json({ user: updatedUser });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 5. ПРИХОВАТИ ГРУ (DISLIKE) ===
router.post('/dislike-game', async (req, res) => {
    try {
        const { nickname, gameId } = req.body;
        const user = await User.findOneAndUpdate(
            { nickname },
            { $addToSet: { dislikedGames: gameId } },
            { new: true }
        ).select('-password');

        if (!user) return res.status(404).json({ message: "Юзера не знайдено" });
        res.json({ user });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 6. ПОВЕРНУТИ ГРУ З ЧОРНОГО СПИСКУ ===
router.post('/undislike-game', async (req, res) => {
    try {
        const { nickname, gameId } = req.body;
        const user = await User.findOneAndUpdate(
            { nickname },
            { $pull: { dislikedGames: gameId } },
            { new: true }
        ).select('-password');

        if (!user) return res.status(404).json({ message: "Юзера не знайдено" });
        res.json({ user });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// === 7. ОТРИМАТИ ДЕТАЛІ ПРИХОВАНИХ ІГОР ===
router.get('/:nickname/disliked-details', async (req, res) => {
    try {
        const user = await User.findOne({ nickname: req.params.nickname });
        if (!user) return res.status(404).json({ message: "Користувача не знайдено" });

        const games = await Game.find({ _id: { $in: user.dislikedGames } });
        res.json(games);
    } catch (error) {
        res.status(500).json({ message: "Помилка отримання даних" });
    }
});

router.get('/all', async (req, res) => {
    try {
        const users = await User.find().select('-password'); // Повертаємо всіх без паролів
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// Зміна статусу блокування користувача
router.put('/:id/toggle-block', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: "Користувача не знайдено" });
        }

        // Перемикаємо статус на протилежний
        user.isBlocked = !user.isBlocked;
        await user.save();

        res.json({ message: "Статус оновлено", isBlocked: user.isBlocked });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера", error: error.message });
    }
});

module.exports = router;