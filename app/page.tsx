"use client";

import React, { useState, useEffect } from "react";

type Section = "home" | "mechanic" | "part-scanner" | "diagnosis" | "garage";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface CarItem {
  id: string;
  brand: string;
  model: string;
  year: string;
  mileage: number;
  lastOilChange: number;
}

export default function AutoDoctorApp() {
  const [activeSection, setActiveSection] = useState<Section>("home");

  // --- 1. ميكانيكي AI ---
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "مرحباً بك في AutoDoctor AI! أنا ميكانيكيك الذكي. اسألني أي سؤال عن سيارتك (بالدارجة الجزائرية، العربية، الفرنسية أو الإنجليزية) وسأعطيك الحل وأسماء القطع باللغات الثلاث.",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // --- 2. فحص القطع والصور ---
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [scanNote, setScanNote] = useState("");
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // --- 3. تشخيص الأعطال ---
  const [carInfoForDiag, setCarInfoForDiag] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [diagResult, setDiagResult] = useState<string | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  // --- 4. سياراتي والصيانة ---
  const [cars, setCars] = useState<CarItem[]>([]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [mileage, setMileage] = useState("");
  const [lastOil, setLastOil] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("autodoctor_cars");
    if (saved) {
      try {
        setCars(JSON.parse(saved));
      } catch {
        // ignore invalid storage
      }
    }
  }, []);

  const saveCars = (updated: CarItem[]) => {
    setCars(updated);
    localStorage.setItem("autodoctor_cars", JSON.stringify(updated));
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userText = chatInput.trim();
    setChatInput("");
    setChatError(null);
    setMessages((prev) => [...prev, { role: "user", content: userText }]);
    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText, mode: "mechanic" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطأ في الاتصال بالخادم");
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setChatLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMime(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage(reader.result as string);
      setScanResult(null);
      setScanError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzePart = async () => {
    if (!selectedImage || scanLoading) return;
    setScanLoading(true);
    setScanError(null);
    setScanResult(null);

    try {
      const base64Data = selectedImage.split(",")[1];
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "part-scanner",
          message: scanNote || "تعرف على هذه القطعة أو إشارة التحذير واشرح وظيفتها.",
          imageBase64: base64Data,
          mimeType: imageMime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تحليل الصورة");
      setScanResult(data.reply);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : "خطأ أثناء تحليل الصورة");
    } finally {
      setScanLoading(false);
    }
  };

  const handleDiagnose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptoms.trim() || diagLoading) return;
    setDiagLoading(true);
    setDiagError(null);
    setDiagResult(null);

    const prompt = `السيارة: ${carInfoForDiag || "غير محددة"}\nالأعراض: ${symptoms}`;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, mode: "diagnosis" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل تشخيص العطل");
      setDiagResult(data.reply);
    } catch (err: unknown) {
      setDiagError(err instanceof Error ? err.message : "خطأ أثناء التشخيص");
    } finally {
      setDiagLoading(false);
    }
  };

  const handleAddCar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !model.trim()) return;
    const newCar: CarItem = {
      id: Date.now().toString(),
      brand: brand.trim(),
      model: model.trim(),
      year: year.trim() || "غير محدد",
      mileage: Number(mileage) || 0,
      lastOilChange: Number(lastOil) || 0,
    };
    saveCars([newCar, ...cars]);
    setBrand("");
    setModel("");
    setYear("");
    setMileage("");
    setLastOil("");
  };

  const handleDeleteCar = (id: string) => {
    saveCars(cars.filter((c) => c.id !== id));
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0d1424]/95 backdrop-blur px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div
            onClick={() => setActiveSection("home")}
            className="cursor-pointer flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-cyan-500/20">
              AD
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-white">
                AutoDoctor <span className="text-cyan-400">AI</span>
              </h1>
              <p className="text-[11px] text-slate-400">Your Mechanic in Your Pocket</p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1.5 sm:gap-2">
            {[
              { id: "home", label: "الرئيسية" },
              { id: "mechanic", label: "ميكانيكي AI" },
              { id: "part-scanner", label: "فحص القطع" },
              { id: "diagnosis", label: "تشخيص الأعطال" },
              { id: "garage", label: "سياراتي" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id as Section)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeSection === tab.id
                    ? "bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/25"
                    : "bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6">
        {/* ==================== 1. الرئيسية ==================== */}
        {activeSection === "home" && (
          <div className="space-y-8">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#101c36] via-[#0d1528] to-[#090f1d] border border-slate-800 p-6 sm:p-10">
              <div className="max-w-2xl space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
                  الجيل الجديد لصيانة السيارات بالذكاء الاصطناعي
                </span>
                <h2 className="text-2xl sm:text-4xl font-black leading-snug text-white">
                  ميكانيكيك الذكي في جيبك.. <span className="text-cyan-400">في أي وقت ومكان</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  افحص قطع سيارتك بالكاميرا، شخّص الأعطال بدقة، وتعرف على أسماء قطع الغيار بالعربية،
                  الفرنسية، والإنجليزية مع متابعة كاملة لصيانة سيارتك.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveSection("mechanic")}
                    className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm transition shadow-lg shadow-cyan-500/20"
                  >
                    ابدأ المحادثة مع ميكانيكي AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection("part-scanner")}
                    className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700 transition"
                  >
                    فحص قطعة بالصورة
                  </button>
                </div>
              </div>
            </section>

            {/* بطاقات الخدمات */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  id: "mechanic",
                  title: "ميكانيكي AI",
                  desc: "محادثة فورية بالدارجة الجزائرية، العربية، الفرنسية والإنجليزية.",
                  badge: "نشط",
                },
                {
                  id: "part-scanner",
                  title: "فحص القطع والطابلو",
                  desc: "ارفع صورة أي قطعة أو لمبة تحذير للتعرف عليها فوراً.",
                  badge: "كاميرا AI",
                },
                {
                  id: "diagnosis",
                  title: "تشخيص الأعطال",
                  desc: "حلل أعراض السيارة واعرف درجة الخطورة والأسباب المحتملة.",
                  badge: "تشخيص ذكي",
                },
                {
                  id: "garage",
                  title: "سياراتي والصيانة",
                  desc: "احفظ سياراتك وتابع موعد تغيير الزيت (Vidange) والفلاتر.",
                  badge: `${cars.length} سيارة`,
                },
              ].map((card) => (
                <div
                  key={card.id}
                  onClick={() => setActiveSection(card.id as Section)}
                  className="cursor-pointer group rounded-2xl bg-[#0e1628] border border-slate-800 hover:border-cyan-500/60 p-5 flex flex-col justify-between transition-all hover:-translate-y-0.5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400">
                        {card.badge}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white group-hover:text-cyan-400 transition">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="pt-4 text-xs font-semibold text-cyan-400">
                    فتح القسم ←
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* ==================== 2. ميكانيكي AI ==================== */}
        {activeSection === "mechanic" && (
          <div className="max-w-4xl mx-auto bg-[#0e1628] border border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[75vh]">
            <div className="px-5 py-4 border-b border-slate-800 bg-[#111b30] flex items-center justify-between">
              <div>
                <h2 className="font-bold text-cyan-400 text-base">ميكانيكي AI المباشر</h2>
                <p className="text-xs text-slate-400">
                  يدعم الدارجة الجزائرية • العربية • Français • English
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      role: "assistant",
                      content: "تم مسح المحادثة. تفضل بطرح سؤالك الجديد حول سيارتك!",
                    },
                  ])
                }
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                محادثة جديدة
              </button>
            </div>

            <div className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-cyan-400 text-slate-950 font-semibold mr-auto rounded-tl-sm"
                      : "bg-slate-900 text-slate-100 ml-auto border border-slate-800 rounded-tr-sm"
                  }`}
                >
                  {m.content}
                </div>
              ))}

              {chatLoading && (
                <div className="inline-block px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-cyan-400 animate-pulse">
                  الميكانيكي الذكي يكتب الإجابة...
                </div>
              )}

              {chatError && (
                <div className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-3 sm:p-4 border-t border-slate-800 bg-[#090f1d] flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="مثال: علاش الطوموبيل تفيبري كي نضرب الفران؟"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-bold text-sm transition"
              >
                إرسال
              </button>
            </form>
          </div>
        )}

        {/* ==================== 3. فحص القطع والصور ==================== */}
        {activeSection === "part-scanner" && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#0e1628] border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-cyan-400">
                فحص قطع السيارات وإشارات الطابلو
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                التقط صورة لقطعة ميكانيكية أو لمبة مشتعلة في لوحة القيادة، وسيقوم الذكاء الاصطناعي
                بالتعرف عليها وشرحها باللغات الثلاث.
              </p>

              <label className="block border-2 border-dashed border-slate-700 hover:border-cyan-400 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-900/50">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                {selectedImage ? (
                  <img
                    src={selectedImage}
                    alt="Preview"
                    className="max-h-52 mx-auto rounded-xl object-contain"
                  />
                ) : (
                  <div className="space-y-2 py-4">
                    <p className="text-sm font-semibold text-cyan-400">
                      اضغط هنا لاختيار أو تصوير صورة
                    </p>
                    <p className="text-xs text-slate-500">JPG, PNG, WEBP</p>
                  </div>
                )}
              </label>

              <input
                type="text"
                value={scanNote}
                onChange={(e) => setScanNote(e.target.value)}
                placeholder="ملاحظة إضافية (اختياري) مثلاً: هادي في موتور 1.6 HDI"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
              />

              <button
                type="button"
                onClick={handleAnalyzePart}
                disabled={!selectedImage || scanLoading}
                className="w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-bold text-sm transition"
              >
                {scanLoading ? "جاري فحص الصورة بالذكاء الاصطناعي..." : "ابدأ الفحص الآن"}
              </button>

              {scanError && (
                <div className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs">
                  {scanError}
                </div>
              )}
            </div>

            <div className="bg-[#0e1628] border border-slate-800 rounded-2xl p-6 flex flex-col">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3 mb-4">
                نتيجة التحليل
              </h3>
              {scanResult ? (
                <div className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed overflow-y-auto max-h-[55vh]">
                  {scanResult}
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center">
                  ارفع صورة واضغط على "ابدأ الفحص الآن" لعرض اسم القطعة ووظيفتها هنا.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 4. تشخيص الأعطال ==================== */}
        {activeSection === "diagnosis" && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            <form
              onSubmit={handleDiagnose}
              className="bg-[#0e1628] border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-cyan-400">تشخيص أعطال السيارة</h2>
              <p className="text-xs text-slate-400">
                صف المشكلة التي تلاحظها في سيارتك وسنحدد لك الأسباب ودرجة الخطورة.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">نوع السيارة والمحرك (اختياري)</label>
                <input
                  type="text"
                  value={carInfoForDiag}
                  onChange={(e) => setCarInfoForDiag(e.target.value)}
                  placeholder="مثال: Renault Symbol 1.2 أو Golf 7 TDI"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300">وصف الأعراض بالتفصيل</label>
                <textarea
                  rows={5}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="مثال: دخان أبيض عند التشغيل صباحاً مع نقص في ماء الرادياتير..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <button
                type="submit"
                disabled={diagLoading || !symptoms.trim()}
                className="w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-bold text-sm transition"
              >
                {diagLoading ? "جاري التشخيص..." : "تحليل العطل"}
              </button>

              {diagError && (
                <div className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs">
                  {diagError}
                </div>
              )}
            </form>

            <div className="bg-[#0e1628] border border-slate-800 rounded-2xl p-6 flex flex-col">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3 mb-4">
                تقرير التشخيص المبدئي
              </h3>
              {diagResult ? (
                <div className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed overflow-y-auto max-h-[55vh]">
                  {diagResult}
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center">
                  اكتب أعراض العطل واضغط على "تحليل العطل" للحصول على التقرير المفصل.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 5. سياراتي والصيانة ==================== */}
        {activeSection === "garage" && (
          <div className="max-w-5xl mx-auto space-y-6">
            <form
              onSubmit={handleAddCar}
              className="bg-[#0e1628] border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-cyan-400">إضافة سيارة إلى مرآبي (My Garage)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="الماركة (مثال: Peugeot)"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                  required
                />
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="الموديل (مثال: 208)"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                  required
                />
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="السنة (مثال: 2019)"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="number"
                  value={mileage}
                  onChange={(e) => setMileage(e.target.value)}
                  placeholder="العداد الحالي (كم)"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="number"
                  value={lastOil}
                  onChange={(e) => setLastOil(e.target.value)}
                  placeholder="آخر تغيير زيت (كم)"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm transition"
              >
                حفظ السيارة
              </button>
            </form>

            {cars.length === 0 ? (
              <div className="bg-[#0e1628] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
                لا توجد سيارات محفوظة حالياً. أضف سيارتك بالأعلى لمتابعة مواعيد تغيير الزيت والصيانة.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cars.map((car) => {
                  const nextOil = car.lastOilChange + 10000;
                  const remaining = nextOil - car.mileage;
                  const needsOil = remaining <= 1000;

                  return (
                    <div
                      key={car.id}
                      className="bg-[#0e1628] border border-slate-800 rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-white">
                          {car.brand} {car.model}{" "}
                          <span className="text-xs text-slate-400">({car.year})</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleDeleteCar(car.id)}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          حذف
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-400 block">العداد الحالي</span>
                          <span className="text-white font-bold text-sm">
                            {car.mileage.toLocaleString()} كم
                          </span>
                        </div>
                        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                          <span className="text-slate-400 block">تغيير الزيت القادم</span>
                          <span className="text-cyan-400 font-bold text-sm">
                            {nextOil.toLocaleString()} كم
                          </span>
                        </div>
                      </div>

                      <div
                        className={`p-3 rounded-xl text-xs font-semibold ${
                          needsOil
                            ? "bg-amber-950/70 border border-amber-600 text-amber-200"
                            : "bg-emerald-950/50 border border-emerald-800 text-emerald-300"
                        }`}
                      >
                        {remaining > 0
                          ? `متبقي ${remaining.toLocaleString()} كم لموعد تغيير الزيت (Vidange).`
                          : `تنبيه: تجاوزت موعد تغيير الزيت بـ ${Math.abs(remaining).toLocaleString()} كم!`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}