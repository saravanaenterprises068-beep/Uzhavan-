const defaults = {
  tradeName: "Saravana Enterprises",
  legalName: "Rajaram Saravanan",
  address: "8/93/285, Pattur Main Road, Chinnapanicheri, Chennai, Tiruvallur, Tamil Nadu 600122, India",
  email: "saravanaenterprises068@gmail.com",
  registration: "GSTIN 33KSEPS6346R1ZP | FSSAI 12426008000750 | Udyam UDYAM-TN-24-0130008",
  phone: "+91 99524 99582",
  dispatch: "We aim to dispatch in-stock orders within 1 to 2 working days after payment confirmation. Working days exclude Sundays and public holidays.",
  delivery: "Allow another 2 to 5 working days after dispatch for your parcel to reach the selected MSS counter. This is an estimate. If it takes longer, contact us with your order number so we can check with MSS.",
  cancellation: "You can cancel for a full refund of the amount paid online until we hand your order to MSS. After dispatch, we cannot accept change-of-mind cancellations. If your parcel is delayed or missing, contact us for help.",
  returns: "Please report problems within 48 hours of collection where possible. For a confirmed issue, we offer a replacement or refund and cover any required return freight. Contact us before returning rice. We do not accept change-of-mind returns. You can still report defects discovered later.",
  refund: "We initiate approved refunds to the original payment method within 2 working days of approval. Razorpay normally takes 3 to 5 working days to process the refund. Your bank may take a further 5 to 7 working days to credit it. Contact us if the credit is overdue."
};

export function withStoreDefaults(contact = {}) {
  const result = {...contact};
  for (const [key, value] of Object.entries(defaults)) {
    if (!result[key]?.trim()) result[key] = value;
  }
  return result;
}
