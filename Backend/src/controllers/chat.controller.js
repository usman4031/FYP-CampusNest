const Chat = require('../models/chat.model');
const { Hostel } = require('../models/hostel.model');
const User = require('../models/user.model');
const { createNotification } = require('./notification.controller');

// GET /api/chats/:roomId
const getMessages = async (req, res) => {
  try {
    const chat = await Chat.findOne({ roomId: req.params.roomId }).populate(
      'messages.senderId messages.receiverId',
      'firstName lastName email'
    );

    if (!chat) {
      // Return empty chat structure instead of error for new chats
      const emptyChat = {
        roomId: req.params.roomId,
        messages: [],
        hostelId: null
      };
      return res.status(200).json(emptyChat);
    }

    res.status(200).json(chat);
  } catch (err) {
    console.error('Error retrieving messages:', err);
    res.status(500).json({ error: 'Error retrieving messages' });
  }
};

// POST /api/chats/:roomId
const sendMessage = async (req, res) => {
  const { senderId, receiverId, message, hostelId } = req.body;
  const { roomId } = req.params;

  console.log(`\n=== SENDING MESSAGE ===`);
  console.log(`Room ID: ${roomId}`);
  console.log(`Sender ID: ${senderId}`);
  console.log(`Receiver ID: ${receiverId}`);
  console.log(`Message: "${message}"`);
  console.log(`Provided hostelId: ${hostelId}`);

  if (!senderId || !receiverId || !message) {
    return res.status(400).json({ error: 'Missing senderId, receiverId or message' });
  }

  try {
    let chat = await Chat.findOne({ roomId });
    console.log(`Existing chat found: ${!!chat}`);
    if (chat) {
      console.log(`Current chat hostelId: ${chat.hostelId || 'NOT SET'}`);
      console.log(`Current messages count: ${chat.messages?.length || 0}`);
    }

    const newMessage = {
      senderId,
      receiverId,
      message,
      timestamp: new Date()
    };

    if (chat) {
      // Chat exists, add the message
      chat.messages.push(newMessage);
      
      // IMPORTANT: Update hostelId if provided, even if it's different from current
      if (hostelId) {
        console.log(`🔄 Updating chat hostelId from ${chat.hostelId || 'NOT SET'} to ${hostelId}`);
        chat.hostelId = hostelId;
      } else if (!chat.hostelId) {
        // Try to determine hostelId from roomId if not provided and not already set
        const ownerId = roomId.split('_')[1];
        if (ownerId) {
          const hostel = await Hostel.findOne({ ownerId }).select('_id name');
          if (hostel) {
            console.log(`🔄 Auto-updating existing chat with hostelId: ${hostel._id} (${hostel.name})`);
            chat.hostelId = hostel._id;
          } else {
            console.log(`❌ No hostel found for ownerId: ${ownerId}`);
          }
        }
      } else {
        console.log(`✅ Chat already has hostelId: ${chat.hostelId}`);
      }
    } else {
      // Create new chat
      const chatData = { 
        roomId, 
        messages: [newMessage] 
      };
      
      if (hostelId) {
        chatData.hostelId = hostelId;
        console.log(`🆕 Creating new chat with provided hostelId: ${hostelId}`);
      } else {
        // Try to determine hostelId from roomId if not provided
        const ownerId = roomId.split('_')[1];
        if (ownerId) {
          const hostel = await Hostel.findOne({ ownerId }).select('_id name');
          if (hostel) {
            chatData.hostelId = hostel._id;
            console.log(`🆕 Creating new chat with auto-detected hostelId: ${hostel._id} (${hostel.name})`);
          } else {
            console.log(`❌ No hostel found for ownerId: ${ownerId}`);
          }
        }
      }
      
      chat = new Chat(chatData);
    }

    await chat.save();
    
    // Verify the saved chat has the correct hostelId and populate sender/receiver
    const savedChat = await Chat.findById(chat._id)
      .populate('hostelId', 'name')
      .populate('messages.senderId messages.receiverId', 'firstName lastName email')
      .lean();
      
    console.log(`✅ Message saved successfully. Final chat hostelId: ${savedChat.hostelId?._id || 'NOT SET'} (${savedChat.hostelId?.name || 'NO NAME'})`);
    
    // Create notification for the receiver
    try {
      const sender = await User.findById(senderId).select('firstName lastName');
      if (sender) {
        await createNotification(receiverId, {
          type: "new_message",
          title: "New Message",
          message: `You have a new message from ${sender.firstName} ${sender.lastName}.`,
          icon: "message",
          actionUrl: `/Inbox/${roomId}`,
          actionLabel: "View Message",
          relatedId: chat._id,
          relatedModel: "Chat",
        }, req);
      }
    } catch (notificationError) {
      console.error("Error creating message notification:", notificationError);
      // Don't fail the message sending if notification creation fails
    }
    
    res.status(200).json({ message: 'Message saved successfully', chat: savedChat });
  } catch (err) {
    console.error('❌ Error saving message:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

module.exports = {
  getMessages,
  sendMessage
};
