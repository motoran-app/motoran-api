const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userQuery = require('../database/mongodb/query');

async function register(payload) {
  try {
    const checkEmail = await userQuery.findOneByEmail(payload.email);
    const allowedDomains = ['.com', '.org', '.net', '.ac.id', '.co.uk'];

    const isValid = allowedDomains.some((domain) =>
      payload.email.endsWith(domain)
    );

    if (!isValid) {
      throw new Error('Email tidak valid');
    }

    if (!payload.email.includes('@')) {
      throw new Error('Email not valid');
    }

    if (checkEmail != null) {
      throw new Error('You already have an account, please log in!');
    }

    if (payload.password.length < 8) {
      throw new Error('Minimal 8 character, please re-generate the password');
    }

    return payload;
  } catch (error) {
    console.error('Error register', error);
    throw error;
  }
}

async function login(payload, ishashed) {
  try {
    const checkUser = await userQuery.findOneByEmail(payload.email);
    if (!checkUser || !checkUser.password) {
      throw new Error('Invalid email or password');
    }

    const user = {
      email: checkUser.email,
      password: checkUser.password,
      isAdmin: checkUser.isAdmin
    };

    // Saat token diperbarui, password di payload sudah berupa hash.
    const isValidPassword = ishashed
      ? payload.password === checkUser.password
      : bcrypt.compareSync(payload.password, checkUser.password);

    if (!isValidPassword) {
      throw new Error('Invalid email or password');
    }

    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '4h' });
    return {
      token: token,
      isAdmin: user.isAdmin
    };
  } catch (err) {
    console.error('Error login: ', err);
    throw err;
  }
}

exports.postRegister = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const isAdmin = false;
    const payload = { name, email, password, isAdmin };
    const user = await register(payload);

    await userQuery.createUser(user);

    res.status(201).json({
      status: 'success',
      message: 'Register success',
      data: {}
    });
  } catch (err) {
    console.error('Error POST Register:', err);
    res.status(400).json({
      status: 'error',
      message: 'Register error: ' + err.message,
      data: {}
    });
  }
};

exports.postLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const { token, isAdmin } = await login({ email, password }, false);

    res.status(200).json({
      status: 'success',
      message: 'Login success',
      data: {
        user: email,
        token: token,
        isAdmin: isAdmin
      }
    });
  } catch (err) {
    console.error('Error POST Login:', err);
    res.status(400).json({
      status: 'error',
      message: 'Login error: ' + err.message,
      data: {}
    });
  }
};

exports.getVerify = async (req, res) => {
  try {
    const { email, password } = req.user;
    const { token, isAdmin } = await login({ email, password }, true);

    res.status(200).json({
      status: 'success',
      message: 'Login success',
      data: {
        user: email,
        token: token,
        isAdmin: isAdmin
      }
    });
  } catch (err) {
    console.error('Error POST Verify Login:', err);
    res.status(400).json({
      status: 'error',
      message: 'Verify Login error: ' + err.message,
      data: {}
    });
  }
};
