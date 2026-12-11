import { NextResponse } from "next/server";
import { GoogleGenAI, Part } from "@google/genai";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "مفتاح GEMINI_API_KEY غير موجود في ملف .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { message, mode, imageBase64, mimeType } = body;

    const ai = new GoogleGenAI({ apiKey });

    let systemInstruction =
      "أنت AutoDoctor AI، خبير ميكانيك سيارات ذكي موجه للسوق الجزائري والعالمي. أجب بنفس لغة المستخدم (الدارجة الجزائرية، العربية الفصحى، الفرنسية أو الإنجليزية). اذكر دائماً أسماء القطع بالعربية والفرنسية والإنجليزية.";

    if (mode === "part-scanner") {
      systemInstruction +=
        " المستخدم أرسل صورة لقطعة سيارة أو إشارة تحذير في لوحة القيادة (Tableau de bord). حلل الصورة بدقة واذكر: 1) اسم القطعة أو الإشارة (بالعربية، الفرنسية، الإنجليزية). 2) وظيفتها أو معنى التحذير. 3) مكان وجودها في السيارة. 4) نصيحة عملية لصاحب السيارة.";
    } else if (mode === "diagnosis") {
      systemInstruction +=
        " المستخدم يصف أعراض عطل في سيارته. قدم تحليلاً منظماً يشمل: 1) الأسباب المحتملة مرتبة من الأكثر شيوعاً. 2) درجة الخطورة (منخفضة / متوسطة / خطيرة - توقف فوراً). 3) فحوصات أولية آمنة يمكن للمستخدم القيام بها بنفسه. 4) القطع المحتمل تغييرها بأسمائها الثلاثية (AR/FR/EN).";
    }

    const parts: (string | Part)[] = [];

    if (imageBase64 && mimeType) {
      parts.push({
        inlineData: {
          data: imageBase64,
          mimeType: mimeType,
        },
      });
    }

    parts.push(
      message && typeof message === "string" && message.trim()
        ? message
        : "قم بتحليل هذه الصورة بالتفصيل."
    );

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: parts,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text || "لم يتم استلام رد من الذكاء الاصطناعي.";
    return NextResponse.json({ reply });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : "حدث خطأ في السيرفر أثناء الاتصال بـ Gemini";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}