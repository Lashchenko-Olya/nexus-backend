const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Game = require('../models/Game');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, 'game-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// === ОНОВЛЕНИЙ МАРШРУТ ДЛЯ ГОЛОВНОЇ СТОРІНКИ ===
router.get('/home', async (req, res) => {
    try {
        // 🔥 1. ТРЕНДИ (КАТАЛОГ): Беремо АБСОЛЮТНО ВСІ ігри з бази!
        // Більше ніяких перевірок на категорію "trends". Просто беремо все і сортуємо за датою.
        const trends = await Game.find().sort({ createdAt: -1 });

        // 🔥 2. РЕКОМЕНДОВАНІ: Беремо ігри, яким ти вручну дала категорію "recommended"
        let recommended = await Game.find({ category: { $regex: /recommended/i } })
            .sort({ createdAt: -1 });

        // Якщо ти ще не встигла додати ігри з категорією "recommended",
        // беремо 12 найновіших ігор з бази, щоб блок рекомендацій не був порожнім.
        if (recommended.length === 0) {
            recommended = trends.slice(0, 12);
        }

        res.json({ trends, recommended });
    } catch (error) {
        console.error("Помилка отримання ігор:", error);
        res.status(500).json({ message: "Помилка сервера" });
    }
});
// 2. ВСІ ІГРИ
router.get('/all', async (req, res) => {
    try {
        const games = await Game.find().sort({ createdAt: -1 });
        res.json(games);
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// 3. ДОДАЄМО НОВУ ГРУ (Твій старий код, тільки poster замінено на img, щоб не було 500 помилки)
router.post('/add', upload.fields([{ name: 'img', maxCount: 1 }, { name: 'background', maxCount: 1 }]), async (req, res) => {
    try {
        const { title, year, developer, tags, genre, category, shortDesc, longDesc, sysReq, steamLink, epicLink, psLink, xboxLink } = req.body;

        const posterPath = req.files && req.files['img'] ? `/uploads/${req.files['img'][0].filename}` : '/poster.jpg';
        const backgroundPath = req.files && req.files['background'] ? `/uploads/${req.files['background'][0].filename}` : '';

        // Розбиваємо текст на масив (Твоя стара логіка)
        const categoryArray = category ? category.split(',') : ['trends'];

        const newGame = new Game({
            title,
            year: year || '2024',
            developer: developer || 'Студія не вказана', // 🔥 ДОДАЄМО СЮДИ
            genre: genre || tags || 'Uncategorized',
            img: posterPath,
            background: backgroundPath,
            category: categoryArray,
            shortDesc,
            longDesc,
            sysReq,
            steamLink,
            epicLink,
            psLink,
            xboxLink
        });

        await newGame.save();
        res.status(201).json({ message: "Гру успішно додано!", game: newGame });
    } catch (error) {
        res.status(500).json({ message: "Помилка при збереженні гри" });
    }
});

// 4. ВИДАЛЕННЯ
router.delete('/:id', async (req, res) => {
    try {
        const deletedGame = await Game.findByIdAndDelete(req.params.id);
        if (!deletedGame) return res.status(404).json({ message: "Гру не знайдено" });
        res.json({ message: "Гру успішно видалено" });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера при видаленні" });
    }
});

// GET 1 GAME
// ОТРИМАННЯ ДЕТАЛЕЙ ГРИ ТА ПІДРАХУНОК ПЕРЕГЛЯДІВ 👁
router.get('/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Невірний формат ID гри" });
        }

        // 🔥 МАГІЯ: Знаходимо гру і одразу додаємо +1 до переглядів ($inc: { views: 1 })
        const game = await Game.findByIdAndUpdate(
            req.params.id,
            { $inc: { views: 1 } },
            { returnDocument: 'after' } // Обов'язково new: true, щоб сервер повернув вже оновлену цифру
        );

        if (!game) {
            return res.status(404).json({ message: "Гру не знайдено в базі" });
        }

        res.json(game);
    } catch (error) {
        console.error("Помилка отримання детальної інформації про гру:", error);
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// 5. ОНОВЛЕННЯ
router.put('/:id', upload.fields([{ name: 'img' }, { name: 'background' }]), async (req, res) => {
    try {
        const game = await Game.findById(req.params.id);
        if (!game) return res.status(404).json({ message: "Гру не знайдено" });

        const fields = ['title', 'year', 'genre', 'category', 'developer', 'shortDesc', 'longDesc', 'sysReq', 'tags', 'steamLink', 'epicLink', 'psLink', 'xboxLink', 'rating'];
        fields.forEach(field => {
            if (req.body[field] !== undefined) {
                game[field] = req.body[field];
            }
        });

        if (req.files && req.files['img']) game.img = `/uploads/${req.files['img'][0].filename}`;
        if (req.files && req.files['background']) game.background = `/uploads/${req.files['background'][0].filename}`;

        await game.save();
        res.json({ message: "Гру успішно оновлено!", game });
    } catch (error) {
        res.status(500).json({ message: "Помилка сервера" });
    }
});

// РЕЙТИНГ (Той, що ми виправили, щоб зірки не дублювалися)
router.post('/save-rating', async (req, res) => {
    const { gameId, nickname, rating } = req.body;
    try {
        const Comment = mongoose.model('Comment');
        let userRating = await Comment.findOne({ gameId, nickname });
        if (userRating) {
            userRating.rating = rating;
            await userRating.save();
        } else {
            userRating = new Comment({ gameId, nickname, rating, text: "" });
            await userRating.save();
        }
        res.json({ success: true, rating: userRating.rating });
    } catch (err) {
        res.status(500).json({ message: "Помилка збереження" });
    }
});
// Переконайся, що зверху файлу підключена модель User
// Якщо її немає, додай цей рядок десь біля const Game = require('../models/Game');
const User = require('../models/User');

// 🔥 РОУТ ДЛЯ РОЗРАХУНКУ MATCH % (ТОП ЖАНРІВ)
// 🔥 СУПЕР-АЛГОРИТМ РЕКОМЕНДАЦІЙ (Ваги, Розробники, Штрафи, Близнюки)
// 🔥 СУПЕР-АЛГОРИТМ РЕКОМЕНДАЦІЙ (Тільки Жанри, Теги та Близнюки)
router.get('/recommendations/:nickname', async (req, res) => {
    try {
        const User = require('../models/User');
        const Game = require('../models/Game');

        const currentUser = await User.findOne({ nickname: req.params.nickname });
        if (!currentUser) return res.status(404).json({ message: "Юзера не знайдено" });

        // 1. СТВОРЮЄМО ПРОФІЛЬ СМАКУ (Без розробників)
        const tasteProfile = {
            genres: {},
            tags: {}
        };

        const addPoints = (category, item, points) => {
            if (!item) return;
            const items = Array.isArray(item) ? item : item.split(',').map(i => i.trim());
            items.forEach(i => {
                if (!tasteProfile[category][i]) tasteProfile[category][i] = 0;
                tasteProfile[category][i] += points;
            });
        };

        // 2. АНАЛІЗУЄМО ДІЇ ЮЗЕРА
        const userGameIds = [];

        if (currentUser.games && currentUser.games.length > 0) {
            for (const userGame of currentUser.games) {
                userGameIds.push(userGame.gameId);
                const fullGame = await Game.findById(userGame.gameId);
                if (!fullGame) continue;

                let points = 0;

                if (userGame.status === 'played') points += 1;
                if (userGame.status === 'wishlist') points += 2;
                if (userGame.status === 'liked') points += 4;

                if (userGame.rating > 0) {
                    if (userGame.rating >= 4) points += parseInt(userGame.rating);
                    if (userGame.rating <= 2) points -= 3;
                }

                if (points !== 0) {
                    addPoints('genres', fullGame.genre, points);
                    addPoints('tags', fullGame.tags, points);
                }
            }
        }

        // 3. АНТИ-MATCH
        if (currentUser.dislikedGames && currentUser.dislikedGames.length > 0) {
            for (const badGameId of currentUser.dislikedGames) {
                userGameIds.push(badGameId);
                const badGame = await Game.findById(badGameId);
                if (badGame) {
                    addPoints('genres', badGame.genre, -5);
                    addPoints('tags', badGame.tags, -5);
                }
            }
        }

        // 4. СПІЛЬНА ФІЛЬТРАЦІЯ (Близнюки)
        const allUsers = await User.find({ _id: { $ne: currentUser._id } });
        const twinRecommendedGameIds = {};

        allUsers.forEach(otherUser => {
            let sharedLikes = 0;
            const otherUserLikes = [];

            otherUser.games.forEach(g => {
                if (g.status === 'liked' || g.rating >= 4) {
                    otherUserLikes.push(g.gameId);
                    if (userGameIds.includes(g.gameId)) sharedLikes++;
                }
            });

            if (sharedLikes >= 2) {
                otherUserLikes.forEach(gameId => {
                    if (!userGameIds.includes(gameId)) {
                        twinRecommendedGameIds[gameId] = (twinRecommendedGameIds[gameId] || 0) + 15;
                    }
                });
            }
        });

        res.json({ tasteProfile, twinBonuses: twinRecommendedGameIds });
    } catch (err) {
        console.error("Помилка генерації рекомендацій:", err);
        res.status(500).json({ message: "Помилка сервера" });
    }
});

module.exports = router;