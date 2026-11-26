import mongoose from "mongoose";
const countSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  sequenceValue: {
    type: Number,
    required: true,
    default: 9999,
  },
});

const counterVariable = mongoose.model("Counter", countSchema);

export default counterVariable;
