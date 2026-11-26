import { registerUser, loginUser } from "../services/authService.js";

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const user = await registerUser({
      name,
      email,
      password,
    });

    //sucessfull message
    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    const statusCode =
      error.message === "Email is already registered" ? 409 : 500;
    return res
      .status(statusCode)
      .json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await loginUser(email, password);
    return res.status(200).json({
      success: true,
      token: result.token,
      user: result.user,
      message: "Login successful",
    });
  } catch (error) {
    console.error("Create product error:", error);
    const statusCode =
      error.message === "Invalid email or password" ? 401 : 500;
    res.status(statusCode).json({ success: false, message: error.message });
  }
};
