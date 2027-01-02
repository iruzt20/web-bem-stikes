import { Bingkai } from "@/components/karya/Bingkai";
import { MemuatSaya } from "@/components/karya/Memuat";

export default function Memuat() {
  return (
    <Bingkai judul="Karya Saya" kembali="/karya">
      <MemuatSaya />
    </Bingkai>
  );
}
