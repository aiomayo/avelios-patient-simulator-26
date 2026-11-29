UPDATE `persona` SET `avatar_model` = 'gertrud.glb', `avatar_rig` = 'mpfb' WHERE `id` = 'gertrud-heart-attack' AND `avatar_model` = 'mpfb.glb';
--> statement-breakpoint
UPDATE `persona` SET `avatar_model` = 'steffan.glb', `avatar_rig` = 'mpfb' WHERE `id` = 'steffan-flu' AND `avatar_model` = 'avatarsdk.glb';
--> statement-breakpoint
UPDATE `persona` SET `avatar_model` = 'sara.glb', `avatar_rig` = 'mpfb' WHERE `id` = 'sara-sunstroke' AND `avatar_model` = 'avaturn.glb';
--> statement-breakpoint
UPDATE `persona` SET `avatar_model` = 'juergen.glb', `avatar_rig` = 'mpfb' WHERE `id` = 'juergen-stroke' AND `avatar_model` = 'avatarsdk.glb';
--> statement-breakpoint
UPDATE `persona` SET `avatar_model` = 'sara.glb', `avatar_rig` = 'mpfb' WHERE `sex` = 'female' AND `avatar_model` IN ('mpfb.glb', 'avaturn.glb');
--> statement-breakpoint
UPDATE `persona` SET `avatar_model` = 'avatarsdk.glb', `avatar_rig` = 'avatarsdk' WHERE `sex` = 'male' AND `avatar_model` IN ('mpfb.glb', 'avaturn.glb');
