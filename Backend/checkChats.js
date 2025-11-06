#!/usr/bin/env node

const mongoose = require('mongoose');
const Chat = require('./src/models/chat.model');
const { Hostel } = require('./src/models/hostel.model');
require('dotenv').config();

const checkChats = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Get all chats
    const allChats = await Chat.find({}).lean();
    console.log(`\nTotal chats found: ${allChats.length}`);

    // Count chats with and without hostelId
    const chatsWithHostelId = allChats.filter(chat => chat.hostelId);
    const chatsWithoutHostelId = allChats.filter(chat => !chat.hostelId);

    console.log(`\nChats with hostelId: ${chatsWithHostelId.length}`);
    console.log(`Chats without hostelId: ${chatsWithoutHostelId.length}`);

    // Show details of chats without hostelId
    if (chatsWithoutHostelId.length > 0) {
      console.log('\n=== Chats without hostelId ===');
      for (const chat of chatsWithoutHostelId) {
        console.log(`RoomId: ${chat.roomId}, Messages: ${chat.messages?.length || 0}`);
        
        // Try to determine what hostel this should be
        const roomIdParts = chat.roomId.split('_');
        if (roomIdParts.length === 2) {
          const ownerId = roomIdParts[1];
          const hostel = await Hostel.findOne({ ownerId }).select('name _id').lean();
          console.log(`  Should be hostel: ${hostel?.name || 'No hostel found for owner'}`);
        }
      }
    }

    // Show details of chats with hostelId
    if (chatsWithHostelId.length > 0) {
      console.log('\n=== Chats with hostelId ===');
      for (const chat of chatsWithHostelId) {
        const hostel = await Hostel.findById(chat.hostelId).select('name _id').lean();
        console.log(`RoomId: ${chat.roomId}, Hostel: ${hostel?.name || 'Unknown'}, Messages: ${chat.messages?.length || 0}`);
      }
    }

    // Check if migration is needed
    if (chatsWithoutHostelId.length > 0) {
      console.log('\n⚠️  Migration needed! Run: node runMigration.js');
    } else {
      console.log('\n✅ All chats have hostelId - no migration needed');
    }

  } catch (error) {
    console.error('Check failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
};

// Run check if this file is executed directly
if (require.main === module) {
  checkChats();
}

module.exports = { checkChats }; 