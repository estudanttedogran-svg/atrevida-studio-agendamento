// Build a WhatsApp deep link with a pre-filled message.
// Handles all Brazilian phone formats robustly.
export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");

  let normalized: string;

  if (digits.startsWith("55") && digits.length >= 12) {
    // Already has country code + area code + number
    normalized = digits;
  } else if (digits.startsWith("55") && digits.length < 12) {
    // Has country code but number is too short — treat as local
    normalized = digits;
  } else if (digits.length >= 10) {
    // Has area code (DDD) + number (8 or 9 digits)
    normalized = `55${digits}`;
  } else {
    // Very short number — add country code and default area code 48 (Florianópolis)
    normalized = `5548${digits}`;
  }

  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}

// Emoji constants using Unicode code points — avoids source file encoding issues
const E = {
  smile: "\u{1F60A}",     // 😊
  green: "\u{1F49A}",     // 💚
  scissors: "\u2702\uFE0F", // ✂️
  woman: "\u{1F469}",     // 👩
  calendar: "\u{1F4C5}",  // 📅
  clock: "\u{1F550}",     // 🕐
  money: "\u{1F4B0}",     // 💰
  leaf: "\u{1F33F}",      // 🌿
  check: "\u2705",        // ✅
  sad: "\u{1F614}",       // 😔
  wave: "\u{1F44B}",      // 👋
};

// Build the booking received acknowledgement message (fires on public booking page immediately after appointment creation)
export function buildBookingReceivedMessage(params: {
  firstName: string;
  serviceName: string;
  professionalName: string;
  fullDate: string;
  time: string;
  price: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! ${E.smile} Recebemos o seu agendamento no Atrevida Studio C&R. ` +
    `Aqui est\u00e3o os detalhes: ` +
    `${E.scissors} Servi\u00e7o: ${params.serviceName} \u2022 ` +
    `${E.woman} Profissional: ${params.professionalName} \u2022 ` +
    `${E.calendar} Data: ${params.fullDate} \u2022 ` +
    `${E.clock} Hor\u00e1rio: ${params.time} \u2022 ` +
    `${E.money} Valor: R$ ${params.price}. ` +
    `Nossa equipe vai confirmar em breve. At\u00e9 l\u00e1! ${E.green}`
  );
}

// Build the acceptance WhatsApp message (fires when admin clicks Aceitar)
export function buildAcceptMessage(params: {
  firstName: string;
  serviceName: string;
  professionalName: string;
  fullDate: string;
  time: string;
  price: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! ${E.check} Seu agendamento no Atrevida Studio C&R foi confirmado! ` +
    `Estamos te esperando ${E.leaf} Detalhes: ` +
    `${E.scissors} Servi\u00e7o: ${params.serviceName} \u2022 ` +
    `${E.woman} Profissional: ${params.professionalName} \u2022 ` +
    `${E.calendar} Data: ${params.fullDate} \u2022 ` +
    `${E.clock} Hor\u00e1rio: ${params.time} \u2022 ` +
    `${E.money} Valor: R$ ${params.price}. ` +
    `At\u00e9 breve! ${E.green}`
  );
}

// Build the refusal WhatsApp message (fires when admin clicks Recusar)
export function buildRefuseMessage(params: {
  firstName: string;
  bookingUrl: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! Infelizmente o hor\u00e1rio que voc\u00ea selecionou no Atrevida Studio C&R n\u00e3o est\u00e1 mais dispon\u00edvel ${E.sad} ` +
    `Por favor, acesse novamente o nosso link de agendamento e escolha um novo hor\u00e1rio: ${params.bookingUrl}. ` +
    `Pedimos desculpas pelo inconveniente! ${E.green}`
  );
}

// Build the chat/conversation starter message
export function buildChatMessage(params: {
  firstName: string;
  serviceName: string;
  fullDate: string;
  time: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! ${E.wave} Vi seu agendamento para ${params.serviceName} ` +
    `no dia ${params.fullDate} \u00e0s ${params.time} aqui no Atrevida Studio C&R. ` +
    `Gostaria de conversar sobre alguns detalhes ${E.smile}`
  );
}

// Build the 12-hour reminder WhatsApp message (fires from Enviar Lembrete button)
export function buildReminderMessage(params: {
  firstName: string;
  serviceName: string;
  professionalName: string;
  fullDate: string;
  time: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! ${E.wave} Passando para lembrar do seu agendamento amanh\u00e3 no Atrevida Studio C&R ${E.green} ` +
    `Servi\u00e7o: ${params.serviceName} \u2022 ` +
    `Profissional: ${params.professionalName} \u2022 ` +
    `Hor\u00e1rio: ${params.time}. ` +
    `Qualquer d\u00favida \u00e9 s\u00f3 chamar. Te esperamos! ${E.smile}`
  );
}

// Build the re-engagement client contact message (from clients page)
export function buildClientContactMessage(params: {
  firstName: string;
  serviceName: string;
}): string {
  return (
    `Ol\u00e1 ${params.firstName}! Tudo bem? ${E.green} Aqui \u00e9 o Atrevida Studio C&R. ` +
    `Gostar\u00edamos de te convidar para agendar seu pr\u00f3ximo ${params.serviceName}. ` +
    `Estamos com hor\u00e1rios dispon\u00edveis e ser\u00e1 um prazer te atender novamente! ${E.smile}`
  );
}
