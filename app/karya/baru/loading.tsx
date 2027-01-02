import { MemuatForm } from "@/components/karya/Memuat";
import { Bingkai } from "@/components/karya/Bingkai";

export default function Memuat() {
  return (
    <Bingkai judul="Kirim Karya" kembali="/karya">
      <MemuatForm />
    </Bingkai>
  );
}
