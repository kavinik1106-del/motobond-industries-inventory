const requireAdmin = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Administrator authentication is required for enquiry management.'
    });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator access is required.' });
  }
  return next();
};

module.exports = requireAdmin;
