import User from '../models/User.model.js';

export const getMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: req.user
      }
    });
  } catch (error) {
    console.log("GET ME ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Please provide email and password' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = await user.generateToken();

    res.status(200).json({
      success: true,
      token,
      data: { user }
    });
  } catch (error) {
    console.log("LOGIN ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const logout = async (req, res) => {
  try {
    req.user.tokens = req.user.tokens.filter((el) => {
      return el !== req.token;
    });
    await req.user.save();
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.log("LOGOUT ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const logoutAll = async (req, res) => {
  try {
    req.user.tokens = [];
    await req.user.save();
    res.status(200).json({ success: true, message: 'Logged out from all devices successfully' });
  } catch (error) {
    console.log("LOGOUT ALL ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const deleteAccount = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'Unable to find user' });
    }
    res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.log("DELETE ACCOUNT ERROR DETAILS: ", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};