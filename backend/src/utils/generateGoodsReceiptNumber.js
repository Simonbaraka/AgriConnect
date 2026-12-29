import Counter from "../models/counter.js";

const generateGoodsReceiptNumber = async (session) => {
  const goodsReceipt = await Counter.findOneAndUpdate(
    { name: "goodsReceipt" },
    {
      $inc: {
        sequenceValue: 1,
      },
    },
    { returnDocument: "after", session: session },
  );

  if (goodsReceipt) {
    return "GRN-" + goodsReceipt.sequenceValue;
  } else {
    throw new Error("Counter document not found");
  }
};

export default generateGoodsReceiptNumber;
