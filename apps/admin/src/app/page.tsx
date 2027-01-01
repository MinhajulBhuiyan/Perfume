import { products } from "@perfume/shared";

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Operator panel</h1>
      <p className="mt-2">{products.length} products</p>
    </main>
  );
}
