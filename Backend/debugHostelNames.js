const mongoose = require('mongoose');
const Chat = require('./src/models/chat.model');
const { Hostel } = require('./src/models/hostel.model');
const User = require('./src/models/user.model');

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/campusnest', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

async function debugHostelNames() {
  try {
    console.log('=== DEBUGGING HOSTEL NAMES ===\n');

    // Get all chats
    const chats = await Chat.find({}).lean();
    console.log(`Total chats found: ${chats.length}`);

    if (chats.length === 0) {
      console.log('No chats found in database');
      return;
    }

    // Get all hostels
    const hostels = await Hostel.find({}).select('name _id ownerId').lean();
    console.log(`Total hostels found: ${hostels.length}`);
    hostels.forEach(h => console.log(`- ${h.name} (ID: ${h._id}, Owner: ${h.ownerId})`));

    // Get all users
    const users = await User.find({}).select('firstName lastName _id userType').lean();
    console.log(`Total users found: ${users.length}`);

    console.log('\n=== CHAT ANALYSIS ===');
    
    for (const chat of chats) {
      console.log(`\nChat ID: ${chat._id}`);
      console.log(`Room ID: ${chat.roomId}`);
      console.log(`Hostel ID: ${chat.hostelId || 'NOT SET'}`);
      console.log(`Messages count: ${chat.messages?.length || 0}`);
      
      // Parse roomId to get tenant and owner
      const [tenantId, ownerId] = chat.roomId.split('_');
      
      const tenant = users.find(u => u._id.toString() === tenantId);
      const owner = users.find(u => u._id.toString() === ownerId);
      
      console.log(`Tenant: ${tenant ? `${tenant.firstName} ${tenant.lastName} (${tenant.userType})` : 'Unknown'}`);
      console.log(`Owner: ${owner ? `${owner.firstName} ${owner.lastName} (${owner.userType})` : 'Unknown'}`);
      
      // Find hostel by hostelId
      if (chat.hostelId) {
        const hostel = hostels.find(h => h._id.toString() === chat.hostelId.toString());
        console.log(`Hostel from hostelId: ${hostel ? hostel.name : 'NOT FOUND'}`);
      } else {
        console.log('Hostel from hostelId: NOT SET');
      }
      
      // Find hostel by owner
      const ownerHostels = hostels.filter(h => h.ownerId.toString() === ownerId);
      console.log(`Hostels owned by ${owner?.firstName}: ${ownerHostels.map(h => h.name).join(', ') || 'None'}`);
      
      // Show latest message
      if (chat.messages && chat.messages.length > 0) {
        const latestMsg = chat.messages[chat.messages.length - 1];
        console.log(`Latest message: "${latestMsg.message}" (${new Date(latestMsg.timestamp).toLocaleString()})`);
      }
    }

    console.log('\n=== TESTING DASHBOARD LOGIC ===');
    
    // Test dashboard logic for a specific user (first owner found)
    const firstOwner = users.find(u => u.userType === 'owner');
    if (firstOwner) {
      console.log(`\nTesting dashboard for owner: ${firstOwner.firstName} ${firstOwner.lastName}`);
      
      const ownerHostels = hostels.filter(h => h.ownerId.toString() === firstOwner._id.toString());
      console.log(`Owner's hostels: ${ownerHostels.map(h => h.name).join(', ')}`);
      
      const ownerChats = chats.filter(chat => chat.roomId.endsWith(`_${firstOwner._id}`));
      console.log(`Owner's chats: ${ownerChats.length}`);
      
      for (const chat of ownerChats) {
        const tenantId = chat.roomId.split('_')[0];
        const tenant = users.find(u => u._id.toString() === tenantId);
        
        let hostel = null;
        if (ownerHostels.length === 1) {
          hostel = ownerHostels[0];
          console.log(`Single hostel case: ${hostel.name}`);
        } else if (chat.hostelId) {
          hostel = hostels.find(h => h._id.toString() === chat.hostelId.toString());
          console.log(`Hostel from chat.hostelId: ${hostel ? hostel.name : 'NOT FOUND'}`);
        } else {
          console.log('No hostelId in chat, would need context analysis');
        }
        
        console.log(`Chat with ${tenant?.firstName}: Hostel = ${hostel?.name || 'Unknown'}`);
      }
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    mongoose.connection.close();
  }
}

debugHostelNames(); 