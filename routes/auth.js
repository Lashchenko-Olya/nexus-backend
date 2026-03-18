const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// --- 1. РЕЄСТРАЦІЯ ---
router.post('/register', async (req, res) => {
    try {
        const { nickname, email, password } = req.body;
        if (!nickname || !email || !password) return res.status(400).json({ message: "Заповніть всі поля!" });

        const existingUser = await User.findOne({ $or: [{ email }, { nickname }] });
        if (existingUser) return res.status(400).json({ message: "Користувач вже існує!" });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({ nickname, email, password: hashedPassword });
        await newUser.save();

        const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET || 'nexus_super_secret_key', { expiresIn: '7d' });

        // 🔥 Беремо всього юзера і видаляємо пароль
        const userResponse = newUser.toObject();
        delete userResponse.password;

        res.status(201).json({
            token,
            user: userResponse // Тепер тут є ВСЕ (включаючи базові порожні платформи)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Внутрішня помилка сервера" });
    }
});

// --- 2. ЛОГІН ---
router.post('/login', async (req, res) => {
    try {
        const { nickname, password } = req.body;
        if (!nickname || !password) return res.status(400).json({ message: "Заповніть всі поля!" });

        // Шукаємо юзера по нікнейму
        const user = await User.findOne({ nickname });
        if (!user) return res.status(400).json({ message: "Користувача з таким нікнеймом не знайдено!" });
        if (user.isBlocked) {
            return res.status(403).json({ message: "Ваш акаунт заблоковано адміністратором." });
        }
        // Перевіряємо пароль
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: "Невірний пароль!" });

        // Створюємо токен
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'nexus_super_secret_key', { expiresIn: '7d' });

        // 🔥 МАГІЯ ТУТ: Беремо всього юзера і видаляємо пароль
        const userResponse = user.toObject();
        delete userResponse.password;

        res.json({
            token,
            user: userResponse // 🔥 Тепер тут ТОЧНО є збережені платформи та ігри!
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Внутрішня помилка сервера" });
    }
});
router.get('/users/all', async (req, res) => {
    try {
        const users = await User.find().select('-password'); // Повертаємо всіх, крім паролів
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера при отриманні юзерів" });
    }
});

// 2. Отримати кількість усіх коментарів
// (Якщо в тебе є окрема модель Comment, імпортуй її зверху: const Comment = require('../models/Comment');)
router.get('/comments/all-count', async (req, res) => {
    try {
        const count = await Comment.countDocuments(); // Рахуємо всі записи в базі коментів
        res.json({ count });
    } catch (err) {
        res.status(500).json({ message: "Помилка сервера при підрахунку відгуків" });
    }
});
module.exports = router;