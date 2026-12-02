const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || error.status || 500;
  if (error.code === 11000) statusCode = 409;
  if (error.name === 'CastError') statusCode = 400;

  const response = {
    success: false,
    message: error.message || 'Internal server error'
  };

  if (error.errors) {
    response.errors = Object.values(error.errors).map((item) => item.message);
  }

  if (process.env.NODE_ENV !== 'production' && error.stack) {
    response.stack = error.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };
