import { redirect } from "next/navigation";

// There is no screen at /checkout itself; the flow starts from the cart
export default function CheckoutIndexPage() {
  redirect("/cart");
}
