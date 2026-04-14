// Build a WhatsApp deep link with a pre-filled message.
// Phone numbers have all non-numeric characters stripped; Brazilian country code 55 is prepended if absent.
export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("55") ? digits : `55${digits}`;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}

// Build the acceptance WhatsApp message
export function buildAcceptMessage(params: {
  firstName: string;
  serviceName: string;
  professionalName: string;
  fullDate: string;
  time: string;
  price: number;
}): string {
  const formattedPrice = params.price.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Olá ${params.firstName}! ✅ Seu agendamento no Atrevida Studio C&R foi confirmado! Serviço: ${params.serviceName} com ${params.professionalName}. Data: ${params.fullDate}. Horário: ${params.time}. Valor: R$ ${formattedPrice}. Te esperamos! 😊`;
}

// Build the refusal WhatsApp message
export function buildRefuseMessage(params: { firstName: string }): string {
  return `Olá ${params.firstName}! Infelizmente o horário que você selecionou no Atrevida Studio C&R não está mais disponível. 😔 Por favor, acesse novamente o nosso link de agendamento e escolha um novo horário. Pedimos desculpas pelo inconveniente!`;
}

// Build the chat/conversation starter message
export function buildChatMessage(params: {
  firstName: string;
  serviceName: string;
  fullDate: string;
  time: string;
}): string {
  return `Olá ${params.firstName}! Vi seu agendamento para ${params.serviceName} no dia ${params.fullDate} às ${params.time} aqui no Atrevida Studio C&R. Gostaria de conversar sobre alguns detalhes.`;
}

// Build the reminder WhatsApp message
export function buildReminderMessage(params: {
  firstName: string;
  serviceName: string;
  professionalName: string;
  fullDate: string;
  time: string;
}): string {
  return `Olá ${params.firstName}! 👋 Passando para lembrar do seu agendamento amanhã no Atrevida Studio C&R. Serviço: ${params.serviceName} com ${params.professionalName}. Horário: ${params.time}. Até amanhã!`;
}

// Build the re-engagement client contact message
export function buildClientContactMessage(params: {
  firstName: string;
  serviceName: string;
}): string {
  return `Olá ${params.firstName}! Tudo bem? Aqui é o Atrevida Studio C&R. Gostaríamos de te convidar para agendar seu próximo ${params.serviceName}. Estamos com horários disponíveis, será um prazer te atender novamente! 😊`;
}
