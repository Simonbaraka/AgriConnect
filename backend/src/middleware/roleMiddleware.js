const authorizeRole = (...role) => {
  return (req, res, next) => {
    const user = req.user;
    if (!user) {
      return res.status(403).json({ message: "Forbidden" });
    }

    if (role.includes(user.role)) {
      return next();
    }

    return res.status(403).json({ message: "Forbidden access" });
  };
};

export default authorizeRole;
