require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Tokens signed now could never be verified.');
  process.exit(1);
}

const path = require('path');
const express = require('express');
const cors = require('cors');

const mongodb = require('./database/mongodb/db');
const authRoutes = require('./routes/auth');
const inventoryRoutes = require('./routes/inventories');
const orderRoutes = require('./routes/orders');
const paymentRoutes = require('./routes/payment');
const uploadRoutes = require('./routes/uploads');

mongodb.connectDB();

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/', authRoutes);
app.use('/inventories', inventoryRoutes);
app.use('/orders', orderRoutes);
app.use('/payment', paymentRoutes);
app.use('/uploads', uploadRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'documentation.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
