import Counter from "../models/counter.js";

const generateSupplierNumber = async () => {
  const supplier = await Counter.findOneAndUpdate(
    { name: "supplier" },
    {
      $inc: {
        sequenceValue: 1,
      },
    },
    { returnDocument: true },
  );

  if (supplier) {
    return "DAD-" + supplier.sequenceValue;
  } else {
    throw new Error("Counter document not found");
  }
};

export default generateSupplierNumber;
