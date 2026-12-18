const MASKED_AVATAR = 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png';

/**
 * Masks community author/commenter details when profileVisibility is 'private' or 'friends'.
 */
export const sanitizeForumUser = (user) => {
    if (!user || typeof user !== 'object') return user;
    if (user.profileVisibility === 'private' || user.profileVisibility === 'friends') {
        return {
            ...user,
            username: 'UrbanSetu Member',
            avatar: MASKED_AVATAR,
            email: undefined,
            isVerified: false,
            profileVisibility: 'private'
        };
    }
    return user;
};

export const sanitizeForumReply = (reply) => {
    if (!reply || typeof reply !== 'object') return reply;
    return {
        ...reply,
        user: sanitizeForumUser(reply.user),
        replyToUser: sanitizeForumUser(reply.replyToUser)
    };
};

export const sanitizeForumComment = (comment) => {
    if (!comment || typeof comment !== 'object') return comment;
    return {
        ...comment,
        user: sanitizeForumUser(comment.user),
        replies: Array.isArray(comment.replies) ? comment.replies.map(sanitizeForumReply) : comment.replies
    };
};

export const sanitizeForumPost = (post) => {
    if (!post || typeof post !== 'object') return post;
    return {
        ...post,
        author: sanitizeForumUser(post.author),
        comments: Array.isArray(post.comments) ? post.comments.map(sanitizeForumComment) : post.comments
    };
};
