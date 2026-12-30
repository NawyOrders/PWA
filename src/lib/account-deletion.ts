// What the public delete-account page says and offers

/** The API accepts this word only, in every language. */
export const DELETE_WORD = "DELETE";

// The API does not store the reason yet; the ids are what it will receive when it does
export const deletionReasons = [
  { id: "NoLongerNeeded", label: "مش محتاج الحساب" },
  { id: "Privacy", label: "خصوصية بياناتي" },
  { id: "BadExperience", label: "تجربة الطلب مش كويسة" },
  { id: "TooManyNotifications", label: "إشعارات كتير" },
  { id: "DuplicateAccount", label: "عندي حساب تاني" },
  { id: "Other", label: "سبب تاني" },
] as const;

// Both lists describe what the backend's erasure job really does; change them together
export const deletedData = [
  "الاسم ورقم الموبايل والإيميل والصورة",
  "العناوين المحفوظة ومواقعها",
  "اسمك ورقمك وعنوانك وملاحظاتك من الطلبات القديمة",
  "المحادثات والإشعارات والأجهزة المسجلة",
];

export const keptData = [
  "الطلبات القديمة (الأصناف والمبالغ والتاريخ) من غير بياناتك، للحسابات",
  "سجلات الدفع وصور إثبات التحويل، وممكن يظهر فيها اسمك أو رقمك",
  "سجل النقاط والكوبونات من غير اسمك أو رقمك",
];
