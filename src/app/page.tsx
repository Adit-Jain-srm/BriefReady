import { redirect } from "next/navigation";

/** Interim until F2 landing film — send judges into the product workspace. */
export default function Home() {
  redirect("/app?stage=analyse");
}
