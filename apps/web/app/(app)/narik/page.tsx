import { ShiftScreen } from "./shift-screen";

export default function NarikPage({ searchParams }: PageProps<"/narik">) {
  return <ShiftScreen searchParams={searchParams} />;
}