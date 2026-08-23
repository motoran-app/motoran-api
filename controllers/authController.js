const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userQuery = require('../database/mongodb/query');
const { ok, fail } = require('../utils/response');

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
    const payload = { name, email, password, isAdmin: false };

    await userQuery.createUser(await register(payload));

    return ok(res, 201, 'Register success');
  } catch (err) {
    console.error('Error POST Register:', err);
    return fail(res, 400, 'Register error: ' + err.message);
  }
};

exports.postLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const { token, isAdmin } = await login({ email, password }, false);

    return ok(res, 200, 'Login success', { user: email, token, isAdmin });
  } catch (err) {
    console.error('Error POST Login:', err);
    return fail(res, 400, 'Login error: ' + err.message);
  }
};

const MIN_PASSWORD_LENGTH = 8;

exports.putPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Dicek tipenya lebih dulu: bcrypt melempar kalau diberi non-string, dan
    // `{}.length < 8` bernilai false sehingga cek panjang saja bisa dilewati.
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return fail(
        res,
        400,
        'Error PUT Password: currentPassword and newPassword must be strings'
      );
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return fail(
        res,
        400,
        `Error PUT Password: new password must be at least ${MIN_PASSWORD_LENGTH} characters`
      );
    }

    const user = await userQuery.findOneByEmail(req.user.email);

    if (!user) {
      return fail(res, 404, 'Error PUT Password: User not found');
    }

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return fail(res, 400, 'Error PUT Password: current password is incorrect');
    }

    // Password lama hanya ada dalam bentuk hash, jadi "sama saja" pun dicocokkan
    // lewat bcrypt, bukan perbandingan string.
    if (await bcrypt.compare(newPassword, user.password)) {
      return fail(
        res,
        400,
        'Error PUT Password: new password must differ from the current one'
      );
    }

    const updated = await userQuery.updatePasswordByEmail(
      req.user.email,
      newPassword
    );

    if (!updated) {
      return fail(res, 404, 'Error PUT Password: User not found');
    }

    return ok(res, 200, 'Password updated successfully');
  } catch (err) {
    console.error('Error PUT Password:', err);
    return fail(res, 400, 'Error PUT Password: ' + err.message);
  }
};

exports.getProfile = async (req, res) => {
  try {
    const user = await userQuery.findProfileByEmail(req.user.email);

    if (!user) {
      return fail(res, 404, 'Error GET Profile: User not found');
    }

    // Dibangun kolom per kolom, bukan menyebar dokumen Mongoose, supaya tidak
    // ada kolom baru yang ikut terkirim hanya karena skemanya bertambah.
    return ok(res, 200, 'GET Profile success', {
      profile: {
        name: user.name || '',
        email: user.email,
        isAdmin: Boolean(user.isAdmin)
      }
    });
  } catch (err) {
    console.error('Error GET Profile:', err);
    return fail(res, 400, 'Error GET Profile: ' + err.message);
  }
};

exports.getVerify = async (req, res) => {
  try {
    const { email, password } = req.user;
    const { token, isAdmin } = await login({ email, password }, true);

    return ok(res, 200, 'Login success', { user: email, token, isAdmin });
  } catch (err) {
    console.error('Error POST Verify Login:', err);
    return fail(res, 400, 'Verify Login error: ' + err.message);
  }
};
