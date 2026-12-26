import { useEffect, useState, type ChangeEvent } from "react";
import { Camera, Upload, AlertCircle, Sparkles } from "lucide-react";
import { api, resolveImageUrl } from "../api";
import type { ClassifyResult, ProductSummary } from "../types";
import { LoadingState } from "../components/States";

export default function ProductStudio() {
  const [samples, setSamples] = useState<ProductSummary[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductSummary | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [similarOnly, setSimilarOnly] = useState<ProductSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .sampleProducts(12)
      .then((res) => setSamples(res.items))
      .catch(() => {
        // handled silently on gallery load
      });
  }, []);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSelectedProduct(null);
    setSimilarOnly(null);
    setResult(null);

    if (file.size > 5 * 1024 * 1024) {
      setError("File exceeds the 5 MB upload limit.");
      return;
    }
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setError("Only JPG, PNG, or WEBP images are accepted.");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setLoading(true);
    api
      .classifyImage(file)
      .then(setResult)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const inspectCatalogItem = (p: ProductSummary) => {
    setError(null);
    setResult(null);
    setPreviewUrl(resolveImageUrl(p.image_url));
    setSelectedProduct(p);
    setLoading(true);
    api
      .similarProducts(p.article_id, 6)
      .then((res) => setSimilarOnly(res.similar_items))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-serif font-bold tracking-tight">Product Studio (DL)</h1>
        <p className="text-sm text-[#6E6A61] mt-1">
          Upload a garment photo to run live ONNX Runtime classification and 512-d cosine-similarity search (no PyTorch on the server).
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 space-y-4">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D8D0C2] rounded-2xl p-8 text-center cursor-pointer hover:border-[#1C1B18] hover:bg-[#FAF8F5] transition-colors">
            <Upload className="w-7 h-7 text-[#6E6A61] mb-2" />
            <span className="text-sm font-semibold">Upload a garment photo</span>
            <span className="text-xs text-[#6E6A61] mt-1">JPG, PNG, or WEBP · max 5 MB</span>
            <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={onInputChange} className="hidden" />
          </label>

          {previewUrl && (
            <div className="rounded-xl overflow-hidden border border-[#E8E2D8] bg-[#F5F2EC] flex items-center justify-center p-2">
              <img src={previewUrl} alt="Preview" className="max-h-56 object-contain rounded-lg" />
            </div>
          )}

          <div className="text-[11px] text-[#6E6A61] bg-[#FAF8F5] border border-[#E8E2D8] rounded-lg p-3 space-y-1">
            <p className="font-semibold text-[#1C1B18] flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" /> Photo disclaimer
            </p>
            <p>
              Uploaded photos are processed strictly in memory and <strong>never saved</strong>. Phone photos with cluttered backgrounds or uneven lighting may perform worse than clean catalogue images.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div className="card p-4 border-[#F2C7BC] bg-[#FFF8F6] text-sm text-[#9A3C26] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {loading && <LoadingState label="Running ONNX Runtime inference & embedding search…" />}

          {!loading && result && (
            <div className="space-y-5">
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#3E6B58]" />
                    <h2 className="font-semibold text-base">Predicted Category</h2>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#1C1B18] text-white text-xs font-semibold">
                    {result.predicted_category} · {Math.round(result.confidence * 100)}%
                  </span>
                </div>
                <div className="space-y-2">
                  {result.top_predictions.map((p) => (
                    <div key={p.category} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{p.category}</span>
                        <span className="tabular-nums text-[#6E6A61]">{(p.confidence * 100).toFixed(1)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F0EBE2] overflow-hidden">
                        <div className="h-full bg-[#334E68] rounded-full" style={{ width: `${Math.round(p.confidence * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card p-5">
                <h2 className="font-semibold text-base mb-3">Visually Similar Catalogue Items</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {result.similar_items.map((item) => (
                    <ProductCard key={item.article_id} item={item} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {!loading && selectedProduct && similarOnly && (
            <div className="card p-5">
              <h2 className="font-semibold text-base mb-1">
                Similar to {selectedProduct.prod_name}
              </h2>
              <p className="text-xs text-[#6E6A61] mb-4">
                Category: {selectedProduct.product_group_name} · Ranked by cosine similarity on L2-normalized 512-d embeddings.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {similarOnly.map((item) => (
                  <ProductCard key={item.article_id} item={item} />
                ))}
              </div>
            </div>
          )}

          <div className="card p-5">
            <h2 className="font-semibold text-base">Or pick a demo catalog item</h2>
            <p className="text-xs text-[#6E6A61] mb-4">Click any item below to query <code className="bg-[#F0EBE2] px-1 rounded">GET /api/products/:id/similar</code>.</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {samples.map((p) => (
                <button
                  key={p.article_id}
                  onClick={() => inspectCatalogItem(p)}
                  className="text-left rounded-xl border border-[#E8E2D8] overflow-hidden hover:border-[#1C1B18] transition-colors cursor-pointer bg-[#FAF8F5]"
                >
                  <img
                    src={resolveImageUrl(p.image_url)}
                    alt={p.prod_name}
                    className="w-full aspect-square object-cover"
                  />
                  <p className="p-1.5 text-[10px] font-medium truncate">{p.product_group_name}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductCard({ item }: { item: ProductSummary }) {
  return (
    <div className="rounded-xl border border-[#E8E2D8] overflow-hidden bg-[#FAF8F5]">
      <img
        src={resolveImageUrl(item.image_url)}
        alt={item.prod_name}
        className="w-full aspect-square object-cover bg-[#F5F2EC]"
      />
      <div className="p-2.5 text-xs">
        <p className="font-semibold truncate">{item.prod_name}</p>
        <p className="text-[11px] text-[#6E6A61]">
          {item.product_group_name} · {item.colour_group_name}
        </p>
        {item.similarity != null && (
          <p className="text-[11px] font-semibold text-[#3E6B58] tabular-nums mt-1">
            Cosine sim: {item.similarity.toFixed(3)}
          </p>
        )}
      </div>
    </div>
  );
}
