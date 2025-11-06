#!/usr/bin/env node

const mongoose = require('mongoose');
const Chat = require('./src/models/chat.model');
const { Hostel } = require('./src/models/hostel.model');
const User = require('./src/models/user.model');
require('dotenv').config();

const createTestData = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    console.log('\n=== Step 1: Check Existing Data ===');
    const existingUsers = await User.find({}).select('_id firstName lastName userType').lean();
    const existingHostels = await Hostel.find({}).select('_id name ownerId').lean();
    const existingChats = await Chat.find({}).lean();

    console.log(`Existing users: ${existingUsers.length}`);
    console.log(`Existing hostels: ${existingHostels.length}`);
    console.log(`Existing chats: ${existingChats.length}`);

    if (existingUsers.length === 0) {
      console.log('\n⚠️  No users found. Please create some users first.');
      return;
    }

    if (existingHostels.length === 0) {
      console.log('\n⚠️  No hostels found. Please create some hostels first.');
      return;
    }

    console.log('\n=== Step 2: Create Test Chats ===');
    
    // Find an owner and tenant
    const owner = existingUsers.find(u => u.userType === 'owner');
    const tenant = existingUsers.find(u => u.userType === 'tenant');

    if (!owner) {
      console.log('⚠️  No owner found. Please create an owner user first.');
      return;
    }

    if (!tenant) {
      console.log('⚠️  No tenant found. Please create a tenant user first.');
      return;
    }

    console.log(`Using owner: ${owner.firstName} ${owner.lastName} (${owner._id})`);
    console.log(`Using tenant: ${tenant.firstName} ${tenant.lastName} (${tenant._id})`);

    // Find hostels for this owner
    const ownerHostels = existingHostels.filter(h => h.ownerId.toString() === owner._id.toString());
    console.log(`Found ${ownerHostels.length} hostels for owner`);

    if (ownerHostels.length === 0) {
      console.log('⚠️  No hostels found for this owner. Please create hostels first.');
      return;
    }

    // Create test chats for each hostel
    for (const hostel of ownerHostels) {
      const roomId = `${tenant._id}_${owner._id}`;
      
      // Check if chat already exists
      let existingChat = await Chat.findOne({ roomId });
      
      if (existingChat) {
        console.log(`Chat already exists for ${hostel.name}, updating hostelId...`);
        existingChat.hostelId = hostel._id;
        await existingChat.save();
      } else {
        console.log(`Creating new chat for ${hostel.name}...`);
        const newChat = new Chat({
          roomId: roomId,
          hostelId: hostel._id,
          messages: [
            {
              senderId: tenant._id,
              receiverId: owner._id,
              message: `Test message for ${hostel.name}`,
              timestamp: new Date()
            }
          ]
        });
        await newChat.save();
      }
    }

    console.log('\n=== Step 3: Verify Test Data ===');
    const finalChats = await Chat.find({}).populate('hostelId', 'name').lean();
    console.log(`Total chats after creation: ${finalChats.length}`);
    
    finalChats.forEach(chat => {
      console.log(`  ${chat.roomId}: ${chat.hostelId?.name || 'No hostel'}`);
    });

    console.log('\n✅ Test data created successfully!');
    console.log('Now try sending messages from different hostels and check the dashboard.');

  } catch (error) {
    console.error('Error creating test data:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
};

// Run if this file is executed directly
if (require.main === module) {
  createTestData();
}

module.exports = { createTestData }; 