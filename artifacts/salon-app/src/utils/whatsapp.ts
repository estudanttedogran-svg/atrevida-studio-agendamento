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
    `Olá ${params.firstName}! 😊 Recebemos o seu agendamento no Atrevida Studio C&R 💚\n\n` +
    `Aqui estão os detalhes:\n` +
    `✂️ Serviço: ${params.serviceName}\n` +
    `👩 Profissional: ${params.professionalName}\n` +
    `📅 Data: ${params.fullDate}\n` +
    `🕐 Horário: ${params.time}\n` +
    `💰 Valor: ${params.price}\n\n` +
    `Nossa equipe vai confirmar em breve. Até lá! 🌿`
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
    `Olá ${params.firstName}! ✅ Seu agendamento no Atrevida Studio C&R foi confirmado! Estamos te esperando 🌿💚\n\n` +
    `Detalhes:\n` +
    `✂️ Serviço: ${params.serviceName}\n` +
    `👩 Profissional: ${params.professionalName}\n` +
    `📅 Data: ${params.fullDate}\n` +
    `🕐 Horário: ${params.time}\n` +
    `💰 Valor: ${params.price}\n\n` +
    `Até breve! 😊`
  );
}

// Build the refusal WhatsApp message (fires when admin clicks Recusar)
// Includes the booking URL so client can rebook
export function buildRefuseMessage(params: {
  firstName: string;
  bookingUrl: string;
}): string {
  return (
    `Olá ${params.firstName}! Infelizmente o horário que você selecionou no Atrevida Studio C&R não está mais disponível 😔\n\n` +
    `Por favor, acesse novamente o nosso link de agendamento e escolha um novo horário:\n` +
    `👉 ${params.bookingUrl}\n\n` +
    `Pedimos desculpas pelo inconveniente! 💚`
  );
}

// Build the chat/conversation starter message
export function buildChatMessage(params: {
  firstName: string;
  serviceName: string;
  fullDate: string;
  time: string;
}): string {
  return `Olá ${params.firstName}! 💚 Vi seu agendamento para ${params.serviceName} no dia ${params.fullDate} às ${params.time} aqui no Atrevida Studio C&R. Gostaria de conversar sobre alguns detalhes 😊`;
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
    `Olá ${params.firstName}! 👋 Passando para lembrar do seu agendamento amanhã no Atrevida Studio C&R 💚\n\n` +
    `✂️ Serviço: ${params.serviceName}\n` +
    `👩 Profissional: ${params.professionalName}\n` +
    `📅 Data: ${params.fullDate}\n` +
    `🕐 Horário: ${params.time}\n\n` +
    `Até amanhã! 🌿`
  );
}

// Build the re-engagement client contact message (from clients page)
export function buildClientContactMessage(params: {
  firstName: string;
  serviceName: string;
}): string {
  return `Olá ${params.firstName}! Tudo bem? 💚 Aqui é o Atrevida Studio C&R. Gostaríamos de te convidar para agendar seu próximo ${params.serviceName}. Estamos com horários disponíveis e será um prazer te atender novamente! 😊`;
}
