const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// РОБИМО ПАПКУ UPLOADS ПУБЛІЧНОЮ
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Підключаємо маршрути
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const gamesRoutes = require('./routes/games');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/comments', require('./routes/comments'));

// 🔥 ДОДАНО: Підключаємо роут налаштувань
app.use('/api/settings', require('./routes/settings'));

// 🔥 ТУТ МАГІЯ: Замінили локальну базу на твою нову хмарну!
const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://test:twt4378TWT@nexus.3qe9m3h.mongodb.net/Nexus";

// 🔥 ДОДАНО: Підключаємо модель налаштувань (перевір, щоб файл у папці models називався Settings.js або setting.js)
const Settings = require('./models/Settings'); // Якщо файл називається з малої літери, напиши './models/setting'

mongoose.connect(MONGO_URI)
    .then(async () => {
        // Змінив текст, щоб ти точно знала, що це працює інтернет-база!
        console.log("Nexus Database: Cloud connection successful! ☁️🚀");

        // 🔥 ДОДАНО: Автоматичне створення конфігу при старті сервера
        try {
            const config = await Settings.findOne({ id: 'global_config' });
            if (!config) {
                await Settings.create({ id: 'global_config', autoApprove: false, blockComments: false });
                console.log("✅ Глобальний конфіг успішно створено в базі!");
            } else {
                console.log("✅ Глобальний конфіг знайдено у базі.");
            }
        } catch (err) {
            console.log("Помилка перевірки конфігу:", err);
        }
    })
    .catch(err => console.log("Database Error:", err));

app.get('/', (req, res) => {
    res.send("Nexus Server is running like a charm! 🚀");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});