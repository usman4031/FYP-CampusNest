const User = require('../models/user.model');
const { Hostel } = require('../models/hostel.model');
const Chat = require('../models/chat.model');
const { asyncHandler } = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

// Helper function to determine hostel from chat context
const determineHostelFromContext = async (chat, hostels, tenantId) => {
  console.log(`\n=== DETERMINING HOSTEL FROM CONTEXT ===`);
  console.log(`Chat roomId: ${chat.roomId}`);
  console.log(`Available hostels: ${hostels.map(h => h.name).join(', ')}`);
  console.log(`Tenant ID: ${tenantId}`);
  
  // First, try to get hostel from chat.hostelId (most reliable)
  if (chat.hostelId) {
    const hostel = hostels.find(h => h._id.toString() === chat.hostelId.toString());
    if (hostel) {
      console.log(`✅ Found hostel from chat.hostelId: ${hostel.name}`);
      return hostel;
    } else {
      console.log(`❌ HostelId ${chat.hostelId} not found in available hostels`);
    }
  } else {
    console.log(`❌ No hostelId in chat`);
  }

  // If no hostelId, try to determine from chat messages
  if (chat.messages && chat.messages.length > 0) {
    // Look for hostel names in recent messages
    const recentMessages = chat.messages.slice(-5); // Last 5 messages
    const messageText = recentMessages.map(msg => msg.message).join(' ').toLowerCase();
    console.log(`Recent messages text: "${messageText}"`);
    
    for (const hostel of hostels) {
      const hostelNameWords = hostel.name.toLowerCase().split(' ');
      // Check if any part of the hostel name appears in messages
      for (const word of hostelNameWords) {
        if (word.length > 3 && messageText.includes(word)) {
          console.log(`✅ Found hostel "${hostel.name}" from message context (word: "${word}")`);
          return hostel;
        }
      }
    }
    console.log(`❌ No hostel names found in recent messages`);
  }

  // If still no match, try to find based on tenant's booking history
  try {
    const Booking = require('../models/booking.model');
    const recentBooking = await Booking.findOne({ 
      userId: tenantId,
      hostelId: { $in: hostels.map(h => h._id) }
    })
    .sort({ createdAt: -1 })
    .populate('hostelId', 'name _id')
    .lean();

    if (recentBooking && recentBooking.hostelId) {
      const hostel = hostels.find(h => h._id.toString() === recentBooking.hostelId._id.toString());
      if (hostel) {
        console.log(`✅ Found hostel "${hostel.name}" from tenant's booking history`);
        return hostel;
      }
    }
    console.log(`❌ No recent bookings found for tenant`);
  } catch (error) {
    console.log('❌ Could not check booking history:', error.message);
  }

  // Last resort: return the first hostel
  console.log(`⚠️ Using first hostel as fallback: ${hostels[0]?.name}`);
  return hostels[0];
};

const getDashboardData = asyncHandler(async (req, res) => {
  const user = req.user; // User object from the middleware
  console.log(`\n=== DASHBOARD REQUEST ===`);
  console.log(`User: ${user.firstName} ${user.lastName} (${user.userType})`);
  console.log(`User ID: ${user._id}`);

  // Check user type and fetch appropriate dashboard data
  if (user.userType === 'owner') {
    // Fetch data for owner dashboard
    const hostels = await Hostel.find({ ownerId: user._id }).select('name _id');
    console.log(`Owner hostels: ${hostels.map(h => ({ name: h.name, id: h._id }))}`);

    // Get all chats where owner is involved (either as sender or receiver)
    const chats = await Chat.find({
      $or: [
        { roomId: { $regex: `_${user._id}$` } }, // roomId ends with owner's ID
        { roomId: { $regex: `^${user._id}_` } }, // roomId starts with owner's ID
        { 'messages.senderId': user._id }, // owner is a sender in any message
        { 'messages.receiverId': user._id } // owner is a receiver in any message
      ]
    }).lean();
    console.log(`Owner chats found: ${chats.length}`);
    console.log(`Chat roomIds found: ${chats.map(c => c.roomId).join(', ')}`);
    
    for (const chat of chats) {
      console.log(`\nChat ${chat.roomId}:`);
      console.log(`  - hostelId: ${chat.hostelId || 'NOT SET'}`);
      console.log(`  - messages: ${chat.messages?.length || 0}`);
      if (chat.hostelId) {
        const hostel = hostels.find(h => h._id.toString() === chat.hostelId.toString());
        console.log(`  - hostel from hostelId: ${hostel ? hostel.name : 'NOT FOUND'}`);
      }
    }

    // Format messages with latest message and timestamp
    const messages = await Promise.all(chats.map(async (chat) => {
      // Extract the other user's ID from roomId (format: userId1_userId2)
      const roomIdParts = chat.roomId.split('_');
      let tenantId = null;
      
      if (roomIdParts.length === 2) {
        // If roomId format is userId1_userId2, find the one that's not the current user
        tenantId = roomIdParts[0] === user._id.toString() ? roomIdParts[1] : roomIdParts[0];
      } else {
        // Fallback: try to find tenant from messages
        const tenantMessage = chat.messages?.find(msg => 
          msg.senderId?.toString() !== user._id.toString() && 
          msg.receiverId?.toString() !== user._id.toString()
        );
        if (tenantMessage) {
          tenantId = tenantMessage.senderId?.toString() || tenantMessage.receiverId?.toString();
        }
      }
      
      // Get tenant user details
      const tenant = tenantId ? await User.findById(tenantId).select('firstName lastName').lean() : null;
      
      // Determine hostel using sophisticated logic
      let hostel = null;
      let hostelSource = 'none';
      
      if (hostels.length === 1) {
        // Owner has only one hostel, use it
        hostel = hostels[0];
        hostelSource = 'single_hostel';
        console.log(`Single hostel case for ${tenant?.firstName}: ${hostel.name}`);
      } else if (hostels.length > 1) {
        // Use sophisticated logic for multiple hostels
        hostel = await determineHostelFromContext(chat, hostels, tenantId);
        hostelSource = 'context_analysis';
      }
      
      console.log(`Final result for ${tenant?.firstName}: Hostel=${hostel?.name} (source: ${hostelSource})`);
      
      const latestMsgObj = chat.messages && chat.messages.length > 0 ? chat.messages[chat.messages.length - 1] : null;
      
      return {
        hostelName: hostel ? hostel.name : 'Unknown Hostel',
        tenantName: tenant ? `${tenant.firstName} ${tenant.lastName}` : 'Unknown Tenant',
        roomId: chat.roomId,
        hostelId: hostel ? hostel._id : null,
        latestMessage: latestMsgObj ? latestMsgObj.message : '',
        latestTimestamp: latestMsgObj ? latestMsgObj.timestamp : null,
        action: 'View Chat',
      };
    }));

    // Sort messages by latestTimestamp descending
    console.log("\n=== SORTING MESSAGES ===");
    console.log("Before sorting:");
    messages.forEach((msg, index) => {
      console.log(`${index + 1}. ${msg.tenantName || msg.hostelName} - ${msg.latestTimestamp} - "${msg.latestMessage}"`);
    });
    
    messages.sort((a, b) => {
      // Handle cases where timestamps might be null or invalid
      const timestampA = a.latestTimestamp ? new Date(a.latestTimestamp) : new Date(0);
      const timestampB = b.latestTimestamp ? new Date(b.latestTimestamp) : new Date(0);
      
      // Sort by timestamp descending (newest first)
      const result = timestampB - timestampA;
      
      console.log(`Comparing: ${a.tenantName || a.hostelName} (${timestampA}) vs ${b.tenantName || b.hostelName} (${timestampB}) = ${result}`);
      
      return result;
    });
    
    console.log("After sorting:");
    messages.forEach((msg, index) => {
      console.log(`${index + 1}. ${msg.tenantName || msg.hostelName} - ${msg.latestTimestamp} - "${msg.latestMessage}"`);
    });

    // Format the listed hostels for the right side of the dashboard
    const listedHostels = hostels.map((hostel) => ({
      _id: hostel._id,
      name: hostel.name,
    }));

    console.log(`\nFinal dashboard response for owner:`);
    console.log(`Message count being sent: ${messages.length}`);
    console.log(`Messages: ${messages.map(m => `${m.tenantName} -> ${m.hostelName}`).join(', ')}`);

    return res.status(200).json({
      success: true,
      data: {
        userType: 'owner',
        messages,
        listedHostels,
      },
    });
  } else if (user.userType === 'tenant') {
    // Fetch data for tenant dashboard
    const chats = await Chat.find({
      $or: [
        { roomId: { $regex: `^${user._id}_` } }, // roomId starts with tenant's ID
        { roomId: { $regex: `_${user._id}$` } }, // roomId ends with tenant's ID
        { 'messages.senderId': user._id }, // tenant is a sender in any message
        { 'messages.receiverId': user._id } // tenant is a receiver in any message
      ]
    }).lean();

    console.log(`Tenant chats found: ${chats.length}`);
    console.log(`Chat roomIds found: ${chats.map(c => c.roomId).join(', ')}`);
    for (const chat of chats) {
      console.log(`Chat ${chat.roomId}: hostelId=${chat.hostelId}, messages=${chat.messages?.length || 0}`);
    }

    // Format messages with latest message and timestamp
    const messages = await Promise.all(chats.map(async (chat) => {
      // Extract the other user's ID from roomId (format: userId1_userId2)
      const roomIdParts = chat.roomId.split('_');
      let ownerId = null;
      
      if (roomIdParts.length === 2) {
        // If roomId format is userId1_userId2, find the one that's not the current user
        ownerId = roomIdParts[0] === user._id.toString() ? roomIdParts[1] : roomIdParts[0];
      } else {
        // Fallback: try to find owner from messages
        const ownerMessage = chat.messages?.find(msg => 
          msg.senderId?.toString() !== user._id.toString() && 
          msg.receiverId?.toString() !== user._id.toString()
        );
        if (ownerMessage) {
          ownerId = ownerMessage.senderId?.toString() || ownerMessage.receiverId?.toString();
        }
      }
      
      // Get owner user details
      const owner = ownerId ? await User.findById(ownerId).select('firstName lastName').lean() : null;
      
      // Try to get hostel from chat.hostelId first (new approach)
      let hostel = null;
      let hostelSource = 'none';
      
      if (chat.hostelId) {
        hostel = await Hostel.findById(chat.hostelId).select('name _id').lean();
        hostelSource = 'chat_hostelId';
        console.log(`Found hostel from chat.hostelId: ${hostel?.name}`);
      }
      
      // Fallback to the old logic if hostelId is not available
      if (!hostel) {
        hostel = await Hostel.findOne({ ownerId: ownerId }).select('name _id').lean();
        hostelSource = 'owner_lookup';
        console.log(`Found hostel from owner lookup: ${hostel?.name}`);
      }
      
      console.log(`Chat ${chat.roomId}: Owner=${owner?.firstName}, Hostel=${hostel?.name} (source: ${hostelSource})`);
      
      const latestMsgObj = chat.messages && chat.messages.length > 0 ? chat.messages[chat.messages.length - 1] : null;
      
      return {
        hostelName: hostel ? hostel.name : 'Unknown Hostel',
        ownerName: owner ? `${owner.firstName} ${owner.lastName}` : 'Unknown Owner',
        roomId: chat.roomId,
        hostelId: hostel ? hostel._id : null,
        latestMessage: latestMsgObj ? latestMsgObj.message : '',
        latestTimestamp: latestMsgObj ? latestMsgObj.timestamp : null,
        action: 'View Chat',
      };
    }));

    // Sort messages by latestTimestamp descending
    console.log("\n=== SORTING MESSAGES ===");
    console.log("Before sorting:");
    messages.forEach((msg, index) => {
      console.log(`${index + 1}. ${msg.ownerName || msg.hostelName} - ${msg.latestTimestamp} - "${msg.latestMessage}"`);
    });
    
    messages.sort((a, b) => {
      // Handle cases where timestamps might be null or invalid
      const timestampA = a.latestTimestamp ? new Date(a.latestTimestamp) : new Date(0);
      const timestampB = b.latestTimestamp ? new Date(b.latestTimestamp) : new Date(0);
      
      // Sort by timestamp descending (newest first)
      const result = timestampB - timestampA;
      
      console.log(`Comparing: ${a.ownerName || a.hostelName} (${timestampA}) vs ${b.ownerName || b.hostelName} (${timestampB}) = ${result}`);
      
      return result;
    });
    
    console.log("After sorting:");
    messages.forEach((msg, index) => {
      console.log(`${index + 1}. ${msg.ownerName || msg.hostelName} - ${msg.latestTimestamp} - "${msg.latestMessage}"`);
    });

    console.log(`\nFinal dashboard response for tenant:`);
    console.log(`Message count being sent: ${messages.length}`);
    console.log(`Messages: ${messages.map(m => `${m.ownerName} -> ${m.hostelName}`).join(', ')}`);

    return res.status(200).json({
      success: true,
      data: {
        userType: 'tenant',
        messages,
      },
    });
  } else {
    throw new ApiError(400, 'Invalid user type');
  }
});

module.exports = {
  getDashboardData,
};