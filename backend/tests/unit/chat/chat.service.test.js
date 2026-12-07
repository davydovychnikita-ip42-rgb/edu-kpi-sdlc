const ChatService = require('../../../src/modules/chat/chat.service');

const sender = { id: 'u1', fullName: 'Покупець', role: 'USER' };

let repo;
let service;

beforeEach(() => {
  repo = {
    findUserById: jest.fn().mockResolvedValue({ id: 'u2', full_name: 'Майстер', is_banned: false }),
    getOrderParticipants: jest.fn().mockResolvedValue({
      id: 'ord-1',
      buyer_id: 'u1',
      seller_ids: ['u2'],
    }),
    createMessage: jest.fn(async (data) => ({
      id: 'm1',
      sender_id: data.senderId,
      receiver_id: data.receiverId,
      order_id: data.orderId,
      message_text: data.messageText,
      sent_at: '2026-12-07T12:00:00.000Z',
    })),
    findUserDialogs: jest.fn().mockResolvedValue([]),
    findDialogMessages: jest.fn().mockResolvedValue([]),
    findMessagesByOrderId: jest.fn().mockResolvedValue([]),
  };
  service = new ChatService(repo);
});

describe('ChatService', () => {
  test('sendMessage зберігає і форматує повідомлення', async () => {
    const msg = await service.sendMessage(sender, {
      receiverId: 'u2',
      orderId: 'ord-1',
      messageText: 'Коли відправка?',
    });

    expect(msg).toMatchObject({
      id: 'm1',
      senderId: 'u1',
      receiverId: 'u2',
      orderId: 'ord-1',
      messageText: 'Коли відправка?',
      senderName: 'Покупець',
    });
  });

  test('sendMessage забороняє писати самому собі (400)', async () => {
    await expect(
      service.sendMessage(sender, { receiverId: 'u1', messageText: 'Привіт' })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test('sendMessage повертає 404 для заблокованого отримувача', async () => {
    repo.findUserById.mockResolvedValue({ id: 'u2', is_banned: true });
    await expect(
      service.sendMessage(sender, { receiverId: 'u2', messageText: 'Привіт' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  test('sendMessage повертає 403, якщо користувач не учасник замовлення', async () => {
    const stranger = { id: 'u3', fullName: 'Сторонній', role: 'USER' };
    await expect(
      service.sendMessage(stranger, {
        receiverId: 'u2',
        orderId: 'ord-1',
        messageText: 'Тест',
      })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  test('getOrderChatHistory дозволяє доступ адміну', async () => {
    const admin = { id: 'admin-1', role: 'ADMIN' };
    const history = await service.getOrderChatHistory(admin, 'ord-1');
    expect(history).toEqual([]);
    expect(repo.findMessagesByOrderId).toHaveBeenCalledWith('ord-1');
  });
});