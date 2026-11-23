import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

//Creating a User
export const registerUser = async ({ email, password, name }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error("Email already exists");
  }
  const user = await User.create({ name, email, password });

  return user;
};

//log in function
export const loginUser = async (email, password) => {
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new Error("Invalid email or password");
  }

  if (!user.isActive) {
    throw new Error("Account is inActive");
  }

  const passwordCompare = await user.comparePassword(password);

  if (!passwordCompare) {
    throw new Error("Invalid email or password");
  }
  if (passwordCompare) {
    console.log("");
  }
  const token = generateToken(user._id, user.role);

  return { user, token };
};
