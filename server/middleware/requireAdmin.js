const { createHash, timingSafeEqual } = require('crypto');

const requireAdmin = (req, res, next) => {
  const adminKey = process.env.ENQUIRY_ADMIN_KEY;
  if (!adminKey || adminKey.length < 32) {
    return res.status(503).json({
      success: false,
      message: 'Enquiry admin access is not configured on the server.'
    });
  }

  const authorization = req.get?.('authorization') || req.headers?.authorization || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const suppliedKey = match?.[1] || '';
  const expectedHash = createHash('sha256').update(adminKey).digest();
  const suppliedHash = createHash('sha256').update(suppliedKey).digest();

  if (!suppliedKey || !timingSafeEqual(suppliedHash, expectedHash)) {
    return res.status(401).json({
      success: false,
      message: 'Administrator authentication is required for enquiry management.'
    });
  }

  return next();
};

module.exports = requireAdmin;
