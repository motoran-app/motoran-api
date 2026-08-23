const mongoose = require("mongoose");
const schema = require("./schema");
const bcrypt = require("bcrypt");

const Users = mongoose.model("User", schema.userSchema);
const Order = mongoose.model("Order", schema.orderSchema);
const Inventory = mongoose.model("Inventory", schema.inventorySchema);

async function getUsers() {
    return Users.find();
}

async function createUser(user) {
    // encrypt user password before creating new user
    user.password = await bcrypt.hash(user.password, 10);
    return Users.create(user);
}

async function updateUser(id, user) {
    return Users.findByIdAndUpdate(id, user, { new: true });
}

async function deleteUser(id) {
    return Users.findByIdAndDelete(id);
}

async function findByName(name) {
    return Users.find({ name: name });
}

async function findOneByEmail(email) {
    return Users.findOne({ email: email });
}

// Hash password tidak boleh ikut keluar ke jalur profil, jadi kolomnya dipilih
// eksplisit -- bukan disaring belakangan dari dokumen lengkap.
async function findProfileByEmail(email) {
    return Users.findOne({ email: email }).select('name email isAdmin');
}

// Menerima password mentah dan meng-hash sendiri, mengikuti kontrak createUser.
// updateUser sengaja tidak dipakai: fungsi itu menulis apa adanya tanpa hashing.
async function updatePasswordByEmail(email, plainPassword) {
    const password = await bcrypt.hash(plainPassword, 10);
    return Users.findOneAndUpdate(
        { email: email },
        { $set: { password: password } },
        { new: true }
    );
}

async function findOrderByEmail(email) {
  return Order.findOne({ email });
}

async function createOrder(email, orderStatus) {
    const newOrder = new Order({ email, orderStatus });
    return await newOrder.save();
}

async function updatePaymentStatusByOrderStatusId(orderStatusId) {
  return Order.findOneAndUpdate(
    { 'orderStatus._id': orderStatusId },
    {
      $set: {
        'orderStatus.$.paymentStatus': 'completed',
        'orderStatus.$.paymentDate': new Date(),
      },
    },
    { new: true }
  );
}

async function updateTakenStatusByOrderStatusId(orderStatusId) {
  return Order.findOneAndUpdate(
    { 'orderStatus._id': orderStatusId },
    {
      $set: {
        'orderStatus.$.takenStatus': 'taken',
        'orderStatus.$.takenAt': new Date(),
      },
    },
    { new: true }
  );
}

async function updateReturnStatusByOrderStatusId(orderStatusId) {
  return Order.findOneAndUpdate(
    { 'orderStatus._id': orderStatusId },
    {
      $set: {
        'orderStatus.$.returnStatus': 'returned',
        'orderStatus.$.returnedAt': new Date(),
      },
    },
    { new: true }
  );
}

async function getCompletedPayment(email) {
  try {
    const userOrders = await Order.findOne({ email });

    if (!userOrders || !userOrders.orderStatus) {
      return null; 
    }

    const completedPayments = userOrders.orderStatus.filter(
      (status) => status.paymentStatus === "completed"
    );

    return {
      email: userOrders.email,
      paymentHistory: completedPayments,
    };
  } catch (error) {
    console.error("Error fetching completed payments:", error);
    throw error; 
  }
}

async function getAllOrders() {
  return Order.find(); 
}

async function getOrderById(id) {
  return Order.findById(id); 
}

async function findOneByOrderId(id) {
  const order = await Order.findOne(
    { 'orderStatus._id': id },
    { 'orderStatus.$': 1, email: 1 }
  );

  if (!order || !order.orderStatus || order.orderStatus.length === 0) {
    return null;
  }

  return order;
}

async function getAllInventories() {
  return Inventory.find();  
}

async function getInventoryById(id) {
  return Inventory.findById(id);  
}

async function createInventory(inventory) {
  return Inventory.create(inventory);
}

async function updateInventory(id, inventory) {
  return Inventory.findByIdAndUpdate(id, inventory, { new: true });
}

async function deleteInventory(id) {
  return Inventory.findByIdAndDelete(id);
}

// Order menyimpan motorId sebagai string lepas tanpa relasi, jadi menghapus
// motor yang masih disewa meninggalkan rujukan menggantung: halaman pembayaran
// pelanggan mencari motor itu di /inventories dan gagal menemukannya.
async function countUnreturnedOrdersForMotor(id) {
  return Order.countDocuments({
    orderStatus: { $elemMatch: { motorId: id, returnStatus: 'unreturned' } }
  });
}

module.exports = {
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    findByName,
    findOneByEmail,
    findProfileByEmail,
    updatePasswordByEmail,
    createOrder,
    updatePaymentStatusByOrderStatusId,
    updateTakenStatusByOrderStatusId,
    updateReturnStatusByOrderStatusId,
    getCompletedPayment,
    getAllOrders,
    getOrderById,
    findOrderByEmail,
    getAllInventories,
    getInventoryById,
    createInventory,
    updateInventory,
    deleteInventory,
    countUnreturnedOrdersForMotor,
    findOneByOrderId
};