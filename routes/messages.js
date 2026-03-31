const express = require('express')
const mongoose = require('mongoose')
const router = express.Router()

const messageModel = require('../schemas/messages')
const { CheckLogin } = require('../utils/authHandler')

router.get('/', CheckLogin, async function (req, res, next) {
    try {
        const currentUserId = req.user._id
        const latestMessages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            {
                $addFields: {
                    otherUser: {
                        $cond: [
                            { $eq: ['$from', currentUserId] },
                            '$to',
                            '$from'
                        ]
                    }
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: '$otherUser',
                    message: { $first: '$$ROOT' }
                }
            },
            { $replaceRoot: { newRoot: '$message' } },
            { $sort: { createdAt: -1 } }
        ])
        res.send(latestMessages)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

router.get('/:userID', CheckLogin, async function (req, res, next) {
    try {
        const currentUserId = req.user._id
        const { userID } = req.params

        if (!mongoose.Types.ObjectId.isValid(userID)) {
            return res.status(400).send({ message: 'userID khong hop le' })
        }

        const messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: userID },
                { from: userID, to: currentUserId }
            ]
        }).sort({ createdAt: 1 })

        res.send(messages)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

router.post('/', CheckLogin, async function (req, res, next) {
    try {
        const from = req.user._id
        const { to, messageContent } = req.body

        if (!mongoose.Types.ObjectId.isValid(to)) {
            return res.status(400).send({ message: 'to khong hop le' })
        }

        if (!messageContent || !messageContent.type || !messageContent.text) {
            return res.status(400).send({ message: 'messageContent khong hop le' })
        }

        if (!['file', 'text'].includes(messageContent.type)) {
            return res.status(400).send({ message: 'type phai la file hoac text' })
        }

        const newMessage = await messageModel.create({
            from,
            to,
            messageContent: {
                type: messageContent.type,
                text: messageContent.text
            }
        })

        res.send(newMessage)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

module.exports = router
