// load Express.js and the MongoDB driver
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
var path = require("path");
const app = express();

// parse JSON request bodies
app.use(express.json());

// configure CORS
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS,POST,PUT,DELETE');
    res.setHeader('Access-Control-Allow-Headers',
        'Origin, Accept, X-Requested-With, Content-Type');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

app.use(function(request, response, next) {
    console.log("Incoming!!! " + request.method + " to " + request.url);
    next();
});

var imagePath = path.resolve(__dirname, "images");
app.use("/image", express.static(imagePath));

// connect to MongoDB (connection string kept in an environment variable)
const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri);
let db;

async function startServer() {
    try {
        await client.connect();
        console.log('Connected successfully to MongoDB');
        db = client.db('AfterschoolWebstore');

        // hi works
        // app.get('/', (req, res) => {
        //     res.send('Select a collection, e.g., /collection/messages');
        // });
        
        // const port = process.env.PORT || 3000;
        // app.listen(port, () => console.log(`Express.js server running at localhost:${port}`));
         app.get('/', (req, res) => {
            res.send('Select a collection, e.g., /collection/messages');
        });

        app.param('collectionName', (req, res, next, collectionName) => {
            req.collection = db.collection(collectionName);
            next();
        });

        app.get('/collection/:collectionName', async (req, res, next) => {
            try {
                const results = await req.collection.find({}).toArray();
                res.send(results);
            } catch (err) {
                next(err);
            }
        });
        app.post('/collection/:collectionName', async (req, res, next) => {
            try {
                const result = await req.collection.insertOne(req.body);
                res.status(201).send({ msg: 'success', insertedId: result.insertedId });
            } catch (err) {
                next(err);
            }
        });

         app.get('/collection/:collectionName/:id', async (req, res, next) => {
            try {
                if (!ObjectId.isValid(req.params.id)) {
                    return res.status(400).send({ msg: 'Invalid ObjectId' });
                }
                const result = await req.collection.findOne({ _id: new ObjectId(req.params.id) });
                res.send(result);
            } catch (err) { next(err); }
        });

        app.put('/collection/:collectionName/:id', async (req, res, next) => {
            try {
                if (!ObjectId.isValid(req.params.id)) {
                    return res.status(400).send({ msg: 'Invalid ObjectId' });
                }
                const result = await req.collection.updateOne(
                    { _id: new ObjectId(req.params.id) }, { $set: req.body });
                res.send(result.matchedCount === 1 ? { msg: 'success' } : { msg: 'error' });
            } catch (err) { next(err); }
        });

        
        app.delete('/collection/:collectionName/:id', async (req, res, next) => {
            try {
                if (!ObjectId.isValid(req.params.id)) {
                    return res.status(400).send({ msg: 'Invalid ObjectId' });
                }
                const result = await req.collection.deleteOne({ _id: new ObjectId(req.params.id) });
                res.send(result.deletedCount === 1 ? { msg: 'success' } : { msg: 'error' });
            } catch (err) { next(err); }
        });

        app.get('/enrolment/:lessonid', async (req, res, next) => {
            try {
                const orders = await db.collection('orders').find({}).toArray();
                let enrolment = 0;
                for (let i = 0; i < orders.length; i++) {
                    for (let j = 0; j < orders[i].lessonIDs.length; j++) {
                        if (orders[i].lessonIDs[j] == req.params.lessonid) {
                            enrolment += 1;
                        }
                    }
                }
                res.send({ enrolment: enrolment });
            } catch (err) {
                next(err);
            }
        });

         app.get('/search', async (req, res, next) => {
            try {
                let lookingFor = req.query.q.toLowerCase();
                let allLessons = await db.collection('lessons').find({}).toArray();
                let found_Lessons = [];
                for (let i = 0; i < allLessons.length; i++) {
                    let lesson = allLessons[i];
                    let teacher = await db.collection('teachers').findOne({ lessonIDs: lesson.id });
                    let lessonText = lesson.subject + ' ' + lesson.location + ' ' + lesson.price + ' ' + lesson.Stock + ' ' + teacher.firstName + ' ' + teacher.lastName;
                    if (lessonText.toLowerCase().indexOf(lookingFor) !== -1) {
                        found_Lessons.push(lesson);
                    }
                }
                res.send(found_Lessons);
            } catch (err) {
                next(err);
            }
        });


        app.use((err, req, res, next) => {
            console.error(err);
            res.status(500).send({ error: 'Server error' });
        });

        app.use(function(req, res) {
            res.status(404);
            res.send("File not found!");
        });
        const port = process.env.PORT || 3000;
        app.listen(port, () => console.log(`Express.js server running at localhost:${port}`));
    } catch (err) {
        console.error('MongoDB connection failed:', err);
    }
}

startServer();