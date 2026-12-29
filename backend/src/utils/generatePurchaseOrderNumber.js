import Counter from "../models/counter.js";

const generatePurchaseOrderNumber = async (session) => {
  const PurchaseOrderNumber = await Counter.findOneAndUpdate(
    { name: "purchaseOrder" },
    {
      $inc: {
        sequenceValue: 1,
      },
    },
    { returnDocument: "after", session: session },
  );

  if (PurchaseOrderNumber) {
    return "PO-" + PurchaseOrderNumber.sequenceValue;
  } else {
    throw new Error("Counter document not found");
  }
};

export default generatePurchaseOrderNumber;
