// npm install jsonwebtoken

const jwt = require("jsonwebtoken"); // Ensure you have required the jwt module
const { fail } = require("../utils/response");

const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1]; // Assumes "Bearer TOKEN" format

  if (!token) {
    return fail(res, 401, "Unauthorized: Authentication required");
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      return fail(res, 401, "Unauthorized: Invalid Authentication");
    }
    req.user = decoded;
    next();
  });
};

/*
app.get("/protected", verifyToken, (req, res) => {
  res.json({ message: "This is a protected route", user: req.user });
});
*/

module.exports = verifyToken;
