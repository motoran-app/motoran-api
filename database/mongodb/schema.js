const mongoose = require('mongoose');

// Define the user schema
const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  password: String,
  isAdmin: { type: Boolean, default: false }
});

const inventorySchema = new mongoose.Schema({
  name: String,
  type: { type: String, enum: ['Skuter', 'Sport'], default: 'Skuter'},
  image: String,
  fuel: Number,
  transmission: { type: String, enum: ['Matic', 'Manual'], default: 'Matic'},
  capacity: Number,
  price: Number,
  total: Number,
  available: Number
});

const orderSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    orderStatus: [
      {
        phoneNumber: { type: String, required: true },
        idCard: { type: String, required: true },
        orderDate: { type: Date, required: true},
        paymentDate: { type: Date, required: false},
        paymentStatus: { type: String, enum: ['completed', 'uncomplete'], default: 'uncomplete'},
        takenDate: { type: Date, required: true},
        takenStatus: { type: String, enum: ['taken', 'untaken'], default: 'untaken'},
        // takenDate/returnDate adalah tanggal yang dipesan pelanggan; takenAt/
        // returnedAt adalah saat admin benar-benar menandai statusnya.
        takenAt: { type: Date, default: null },
        returnDate: { type: Date, required: true},
        returnStatus: { type: String, enum: ['returned', 'unreturned'], default: 'unreturned'},
        returnedAt: { type: Date, default: null },
        motorId: { type: String, required: true },
      },
    ],
  }
);

module.exports = {
  userSchema,
  inventorySchema,
  orderSchema,
};