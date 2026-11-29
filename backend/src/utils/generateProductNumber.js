import Counter from "../models/counter.js";

const generateProductNumber = async (session) => {
  const product = await Counter.findOneAndUpdate(
    { name: "product" },
    {
      $inc: {
        sequenceValue: 1,
      },
    },
    { new: true, session: session },
  );

  if (product) {
    return "PRD-" + product.sequenceValue;
  } else {
    throw new Error("Counter document not found");
  }
};

export default generateProductNumber;
