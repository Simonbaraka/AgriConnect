export const calculateStockStatus = (quantityAvailable, referenceQuantity) => {
  if (
    typeof referenceQuantity !== "number" ||
    !Number.isFinite(referenceQuantity) ||
    referenceQuantity <= 0
  ) {
    return {
      stockPercentage: null,
      stockStatus: "Not configured",
    };
  }

  if (
    typeof quantityAvailable !== "number" ||
    !Number.isFinite(quantityAvailable) ||
    quantityAvailable < 0
  ) {
    throw new Error("Invalid available quantity");
  }

  const stockPercentage = (quantityAvailable / referenceQuantity) * 100;

  if (stockPercentage === 0) {
    return { stockPercentage, stockStatus: "Out of stock" };
  } else if (stockPercentage <= 5) {
    return { stockPercentage, stockStatus: "Very critical" };
  } else if (stockPercentage <= 25) {
    return { stockPercentage, stockStatus: "Critical" };
  } else if (stockPercentage <= 50) {
    return { stockPercentage, stockStatus: "Low" };
  } else {
    return { stockPercentage, stockStatus: "Normal" };
  }
};
