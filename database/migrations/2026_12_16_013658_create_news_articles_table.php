<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('news_articles', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('title');
            $table->string('category')->nullable();
            $table->string('author')->nullable();
            $table->text('summary')->nullable();
            $table->longText('body')->nullable();
            $table->text('caption')->nullable();
            $table->json('photos')->nullable();
            $table->string('video')->nullable();
            $table->boolean('featured')->default(false);
            $table->string('publish_at', 16)->nullable()->index();
            $table->timestamps();
        });
        $articles = json_decode(file_get_contents(database_path('seeders/news-articles.json')), true, flags: JSON_THROW_ON_ERROR);
        foreach ($articles as $article) {
            $article['photos'] = json_encode($article['photos'], JSON_THROW_ON_ERROR);
            DB::table('news_articles')->insert($article);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('news_articles');
    }
};
